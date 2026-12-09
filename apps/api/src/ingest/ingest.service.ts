import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { SchedulerRegistry } from '@nestjs/schedule'
import { CronJob } from 'cron'
import { CarsRepository } from '../cars/cars.repository'
import { UsersService } from '../users/users.service'
import { CarImagesService } from '../cars/car-images.service'
import { AccountService } from '../account/account.service'
import { LISTING_SOURCE, ListingSource } from './listing-source'

/**
 * Планировщик (cron): периодически «собирает» новые объявления из источника и
 * снимает часть старых (имитация продажи). Так база живёт как реальный агрегатор.
 *
 * Настройки (env):
 *  INGEST_ENABLED=true|false   — включить планировщик (по умолчанию true, в тестах false)
 *  INGEST_CRON="*\/15 * * * *"  — расписание в формате cron
 *  INGEST_BATCH=20             — сколько новых объявлений за запуск
 *  INGEST_DEACTIVATE=10        — сколько старых снять за запуск
 *  INGEST_PRICE_DROPS=8        — у скольких объявлений продавец снижает цену (3–10%)
 *
 * Po każdym cyklu: zdjęcia dla nowych ogłoszeń, powiadomienia o obniżkach cen ulubionych
 * i o nowych ogłoszeniach pasujących do obserwowanych wyszukiwań.
 */
@Injectable()
export class IngestService implements OnModuleInit {
  private readonly logger = new Logger('Ingest')
  private running = false

  constructor(
    private readonly cars: CarsRepository,
    private readonly config: ConfigService,
    private readonly scheduler: SchedulerRegistry,
    private readonly users: UsersService,
    private readonly images: CarImagesService,
    private readonly account: AccountService,
    @Inject(LISTING_SOURCE) private readonly source: ListingSource,
  ) {}

  onModuleInit() {
    const enabled =
      this.config.get<string>('INGEST_ENABLED') !== 'false' &&
      this.config.get<string>('NODE_ENV') !== 'test' &&
      // seed-скрипт поднимает тот же AppModule — там планировщик не нужен
      process.env.SEED_PROCESS !== 'true'
    if (!enabled) return

    const expr = this.config.get<string>('INGEST_CRON') ?? '*/15 * * * *'
    const job = CronJob.from({ cronTime: expr, onTick: () => void this.run(), start: true })
    this.scheduler.addCronJob('listings-ingest', job)

    // раз в сутки (03:00) чистим брошенные гостевые сессии старше 30 дней
    const cleanup = CronJob.from({
      cronTime: '0 3 * * *',
      onTick: async () => {
        const n = await this.users.deleteStaleGuests(30).catch(() => 0)
        if (n) this.logger.log(`removed ${n} stale guest users`)
      },
      start: true,
    })
    this.scheduler.addCronJob('guest-cleanup', cleanup)
    this.logger.log(`scheduled "${expr}" (source: ${this.source.name})`)
  }

  /** Один цикл импорта. Публичный — можно дёрнуть вручную (POST /ingest/run). */
  async run(): Promise<{
    added: number
    deactivated: number
    priceDrops: number
    notifications: number
    active: number
  }> {
    if (this.running)
      return { added: 0, deactivated: 0, priceDrops: 0, notifications: 0, active: await this.cars.countActive() }
    this.running = true
    try {
      const batch = Number(this.config.get('INGEST_BATCH') ?? 20)
      const toDeactivate = Number(this.config.get('INGEST_DEACTIVATE') ?? 10)
      const fresh = await this.source.fetchNew(batch)
      await this.cars.bulkInsert(fresh)
      const deactivated = await this.cars.deactivateRandom(toDeactivate)
      await this.images.backfill()
      const drops = await this.cars.randomPriceDrops(Number(this.config.get('INGEST_PRICE_DROPS') ?? 8))
      const notifications =
        (await this.account.notifyPriceDrops(drops)) + (await this.account.checkSavedSearches())
      const active = await this.cars.countActive()
      this.logger.log(
        `+${fresh.length} new, −${deactivated} sold, ${drops.length} price drops, ${notifications} notifications, active: ${active}`,
      )
      return { added: fresh.length, deactivated, priceDrops: drops.length, notifications, active }
    } catch (e) {
      this.logger.error('ingest failed', e as Error)
      throw e
    } finally {
      this.running = false
    }
  }
}
