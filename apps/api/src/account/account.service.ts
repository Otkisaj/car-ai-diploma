import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common'
import { CarSearchParamsSchema, SavedSearch, SavedSearchCreate, toCarWhere } from '@car/shared'
import { CarsRepository } from '../cars/cars.repository'
import { AccountRepository } from './account.repository'

const MAX_SAVED_SEARCHES = 20

const formatZl = (n: number) => `${n.toLocaleString('pl-PL')} zł`

@Injectable()
export class AccountService {
  private readonly logger = new Logger('Alerts')

  constructor(
    private readonly account: AccountRepository,
    private readonly cars: CarsRepository,
  ) {}

  favoriteIds(userId: number) {
    return this.account.favoriteIds(userId)
  }

  favorites(userId: number) {
    return this.account.favorites(userId)
  }

  async addFavorite(userId: number, carId: string) {
    const added = await this.account.addFavorite(userId, carId)
    if (!added && !(await this.cars.findByCarId(carId))) throw new NotFoundException('Listing not found')
    return { ok: true as const }
  }

  async removeFavorite(userId: number, carId: string) {
    await this.account.removeFavorite(userId, carId)
    return { ok: true as const }
  }

  /** Lista obserwowanych wyszukiwań z liczbą pasujących i nowych (od ostatniego sprawdzenia). */
  async savedSearches(userId: number): Promise<SavedSearch[]> {
    const rows = await this.account.savedSearches(userId)
    return Promise.all(
      rows.map(async (r) => {
        const where = toCarWhere(CarSearchParamsSchema.parse(r.params))
        const [matches, new_matches] = await Promise.all([
          this.cars.countMatches(where),
          this.cars.countMatches(where, new Date(r.created_at)),
        ])
        return { id: r.id, title: r.title, params: r.params, created_at: r.created_at, matches, new_matches }
      }),
    )
  }

  async addSavedSearch(userId: number, body: SavedSearchCreate) {
    if ((await this.account.countSavedSearches(userId)) >= MAX_SAVED_SEARCHES)
      throw new BadRequestException(`Limit: ${MAX_SAVED_SEARCHES} saved searches`)
    const id = await this.account.addSavedSearch(userId, body.title, body.params)
    return { id }
  }

  async removeSavedSearch(userId: number, id: number) {
    await this.account.removeSavedSearch(userId, id)
    return { ok: true as const }
  }

  notifications(userId: number) {
    return this.account.notifications(userId)
  }

  async markAllRead(userId: number) {
    await this.account.markAllRead(userId)
    return { ok: true as const }
  }

  // ───────────────────────── wywoływane przez cron

  /** Nowe ogłoszenia pasujące do obserwowanych wyszukiwań → powiadomienia. */
  async checkSavedSearches(): Promise<number> {
    const now = new Date()
    let created = 0
    for (const s of await this.account.allSavedSearches()) {
      const parsed = CarSearchParamsSchema.safeParse(s.params)
      if (!parsed.success) continue
      const found = await this.cars.newMatches(toCarWhere(parsed.data), s.last_checked_at, 5)
      created += await this.account.notify(
        found.map((c) => ({
          user_id: s.user_id,
          kind: 'new_match' as const,
          message: `„${s.title}”: ${c.name} — ${formatZl(c.price_zl)}`,
          car_id: c.car_id,
          saved_search_id: s.id,
        })),
      )
      await this.account.touchSavedSearch(s.id, now)
    }
    if (created) this.logger.log(`${created} new-match notifications`)
    return created
  }

  /** Obniżki cen ogłoszeń z ulubionych → powiadomienia. */
  async notifyPriceDrops(drops: { car_id: string; name: string; old_price: number; new_price: number }[]) {
    const byCar = new Map(drops.map((d) => [d.car_id, d]))
    const fans = await this.account.favoritedBy([...byCar.keys()])
    return this.account.notify(
      fans.map((f) => {
        const d = byCar.get(f.car_id)!
        const pct = Math.round((1 - d.new_price / d.old_price) * 100)
        return {
          user_id: f.user_id,
          kind: 'price_drop' as const,
          message: `${d.name}: ${formatZl(d.old_price)} → ${formatZl(d.new_price)} (−${pct}%)`,
          car_id: d.car_id,
          saved_search_id: null,
        }
      }),
    )
  }
}
