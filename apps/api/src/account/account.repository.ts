import { Inject, Injectable } from '@nestjs/common'
import { Pool } from 'pg'
import { Car, Notifications, SavedSearch } from '@car/shared'
import { PG_POOL } from '../database/database.constants'

/** Ulubione, obserwowane wyszukiwania i powiadomienia zalogowanego użytkownika (także gościa). */
@Injectable()
export class AccountRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  // ───────────────────────── ulubione

  async favoriteIds(userId: number): Promise<string[]> {
    const res = await this.pool.query<{ car_id: string }>(
      'SELECT car_id FROM favorites WHERE user_id = $1 ORDER BY created_at DESC',
      [userId],
    )
    return res.rows.map((r) => r.car_id)
  }

  async favorites(userId: number): Promise<(Car & { is_active: boolean })[]> {
    const res = await this.pool.query<Car & { is_active: boolean }>(
      `SELECT c.id, c.car_id AS "carId", c.link, c.name, c.price_zl, c.year, c.color, c.horsepower,
              c.engine_volume_cm3, c.mileage_km, c.brand, c.model, c.description, c.fuel_type, c.doors,
              c.body_type, c.transmission, c.image, c.city, c.published_at, c.generation, c.version,
              c.trim_level AS "trim", c.previous_price_zl, c.is_active
       FROM favorites f JOIN cars c ON c.car_id = f.car_id
       WHERE f.user_id = $1 ORDER BY f.created_at DESC`,
      [userId],
    )
    return res.rows
  }

  async addFavorite(userId: number, carId: string): Promise<boolean> {
    const res = await this.pool.query(
      `INSERT INTO favorites (user_id, car_id)
       SELECT $1, car_id FROM cars WHERE car_id = $2
       ON CONFLICT DO NOTHING`,
      [userId, carId],
    )
    return (res.rowCount ?? 0) > 0
  }

  async removeFavorite(userId: number, carId: string): Promise<void> {
    await this.pool.query('DELETE FROM favorites WHERE user_id = $1 AND car_id = $2', [userId, carId])
  }

  // ───────────────────────── obserwowane wyszukiwania

  async savedSearches(userId: number) {
    const res = await this.pool.query<Omit<SavedSearch, 'matches' | 'new_matches'> & { last_checked_at: Date }>(
      `SELECT id, title, params, created_at, last_checked_at FROM saved_searches
       WHERE user_id = $1 ORDER BY created_at DESC`,
      [userId],
    )
    return res.rows
  }

  async countSavedSearches(userId: number): Promise<number> {
    const res = await this.pool.query<{ n: number }>(
      'SELECT COUNT(*)::int AS n FROM saved_searches WHERE user_id = $1',
      [userId],
    )
    return res.rows[0].n
  }

  async addSavedSearch(userId: number, title: string, params: object): Promise<number> {
    const res = await this.pool.query<{ id: number }>(
      'INSERT INTO saved_searches (user_id, title, params) VALUES ($1, $2, $3) RETURNING id',
      [userId, title, JSON.stringify(params)],
    )
    return res.rows[0].id
  }

  async removeSavedSearch(userId: number, id: number): Promise<void> {
    await this.pool.query('DELETE FROM saved_searches WHERE user_id = $1 AND id = $2', [userId, id])
  }

  /** Wszystkie obserwowane wyszukiwania — dla crona. */
  async allSavedSearches() {
    const res = await this.pool.query<{
      id: number
      user_id: number
      title: string
      params: Record<string, unknown>
      last_checked_at: Date
    }>('SELECT id, user_id, title, params, last_checked_at FROM saved_searches')
    return res.rows
  }

  async touchSavedSearch(id: number, at: Date): Promise<void> {
    await this.pool.query('UPDATE saved_searches SET last_checked_at = $2 WHERE id = $1', [id, at])
  }

  // ───────────────────────── powiadomienia

  async notify(
    rows: {
      user_id: number
      kind: 'new_match' | 'price_drop'
      message: string
      car_id: string | null
      saved_search_id: number | null
    }[],
  ): Promise<number> {
    if (!rows.length) return 0
    const res = await this.pool.query(
      `INSERT INTO notifications (user_id, kind, message, car_id, saved_search_id)
       SELECT * FROM unnest($1::int[], $2::text[], $3::text[], $4::text[], $5::int[])`,
      [
        rows.map((r) => r.user_id),
        rows.map((r) => r.kind),
        rows.map((r) => r.message),
        rows.map((r) => r.car_id),
        rows.map((r) => r.saved_search_id),
      ],
    )
    return res.rowCount ?? 0
  }

  /** Użytkownicy, którzy mają dane ogłoszenia w ulubionych (powiadomienie o obniżce). */
  async favoritedBy(carIds: string[]) {
    if (!carIds.length) return []
    const res = await this.pool.query<{ user_id: number; car_id: string }>(
      'SELECT user_id, car_id FROM favorites WHERE car_id = ANY($1)',
      [carIds],
    )
    return res.rows
  }

  async notifications(userId: number, limit = 30): Promise<Notifications> {
    const [list, unread] = await Promise.all([
      this.pool.query<Notifications['docs'][number]>(
        `SELECT n.id, n.kind, n.message, n.car_id, c.name AS car_name, c.image AS car_image,
                c.price_zl, n.saved_search_id, n.read_at, n.created_at
         FROM notifications n LEFT JOIN cars c ON c.car_id = n.car_id
         WHERE n.user_id = $1 ORDER BY n.created_at DESC LIMIT $2`,
        [userId, limit],
      ),
      this.pool.query<{ n: number }>(
        'SELECT COUNT(*)::int AS n FROM notifications WHERE user_id = $1 AND read_at IS NULL',
        [userId],
      ),
    ])
    return { unread: unread.rows[0].n, docs: list.rows }
  }

  async markAllRead(userId: number): Promise<void> {
    await this.pool.query(
      'UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL',
      [userId],
    )
  }
}
