import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common'
import { chooseCarImage } from '@car/shared'
import { CarsRepository } from './cars.repository'

/**
 * Przypisuje zdjęcia ogłoszeniom, które ich nie mają (stare placeholdery z loremflickr,
 * import `cars-data.sql`). Uruchamiane po starcie API, w każdym cyklu crona i z panelu admina.
 */
@Injectable()
export class CarImagesService implements OnApplicationBootstrap {
  private readonly logger = new Logger('CarImages')
  private running: Promise<number> | null = null

  constructor(private readonly cars: CarsRepository) {}

  onApplicationBootstrap() {
    if (process.env.NODE_ENV === 'test' || process.env.SEED_PROCESS === 'true') return
    // w tle — nie blokuje startu API
    void this.backfill().catch((e) => this.logger.error('image backfill failed', e as Error))
  }

  /** Zwraca liczbę uzupełnionych ogłoszeń. Równoległe wywołania czekają na to samo zadanie. */
  backfill(): Promise<number> {
    this.running ??= this.run().finally(() => (this.running = null))
    return this.running
  }

  private async run(): Promise<number> {
    let total = 0
    for (;;) {
      const batch = await this.cars.withoutLocalImage(500)
      if (!batch.length) break
      await this.cars.applyImages(
        batch.map((c) => {
          const pick = chooseCarImage({ carId: c.car_id, ...c })
          return {
            car_id: c.car_id,
            image: pick.image,
            color: pick.color ?? c.color,
            body_type: pick.body_type !== c.body_type ? pick.body_type : null,
          }
        }),
      )
      total += batch.length
    }
    if (total) this.logger.log(`assigned images to ${total} listings`)
    return total
  }
}
