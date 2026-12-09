import { Inject, Injectable } from '@nestjs/common'
import { Pool } from 'pg'
import {
  AdminCar,
  AdminCarPatch,
  AdminCarsPage,
  AdminCarsQuery,
  Car,
  CarsMeta,
  CarWhere,
  COLOR_VALUES,
  PaginatedCars,
  PriceHistoryPoint,
  PriceStats,
} from '@car/shared'
import { PG_POOL } from '../database/database.constants'
import { buildWhere, parseSort } from './car-where.translator'

// Алиасы snake_case → имена полей Car, чтобы строка БД была готовым Car.
const SELECT_COLS = `id, car_id AS "carId", link, name, price_zl, year, color, horsepower,
  engine_volume_cm3, mileage_km, brand, model, description, fuel_type, doors, body_type,
  transmission, image, city, published_at, generation, version, trim_level AS "trim",
  previous_price_zl`

// колонки для bulk-вставки (порядок = порядок значений в rowValues)
const INSERT_COLS = [
  'car_id',
  'link',
  'name',
  'price_zl',
  'year',
  'color',
  'horsepower',
  'engine_volume_cm3',
  'mileage_km',
  'brand',
  'model',
  'description',
  'fuel_type',
  'doors',
  'body_type',
  'transmission',
  'image',
  'city',
  'published_at',
  'generation',
  'version',
  'trim_level',
]

export interface NewCar {
  carId: string
  link: string
  name: string
  price_zl: number
  year: number
  color: string
  horsepower: number
  engine_volume_cm3: number
  mileage_km: number
  brand: string
  model: string
  description: string
  fuel_type: string
  doors: number
  body_type: string
  transmission: 'Manual' | 'Automatic' | 'Semi-Automatic'
  image: string
  city: string
  published_at: Date
  /** generacja, np. "VII", "F30" */
  generation: string | null
  /** wersja silnikowa, np. "1.6 TDI", "320d" */
  version: string | null
  /** wersja wyposażenia, np. "Comfortline" */
  trim: string | null
}

const rowValues = (c: NewCar): unknown[] => [
  c.carId,
  c.link,
  c.name,
  c.price_zl,
  c.year,
  c.color,
  c.horsepower,
  c.engine_volume_cm3,
  c.mileage_km,
  c.brand,
  c.model,
  c.description,
  c.fuel_type,
  c.doors,
  c.body_type,
  c.transmission,
  c.image,
  c.city,
  c.published_at,
  c.generation,
  c.version,
  c.trim,
]

// В поиске и статистике участвуют только активные (не «проданные») объявления.
const activeWhere = (where: CarWhere) => {
  const { sql, params } = buildWhere(where)
  return { sql: `is_active AND (${sql})`, params }
}

@Injectable()
export class CarsRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async search(where: CarWhere = {}, limit = 10, page = 1, sort?: string): Promise<PaginatedCars> {
    const { sql, params } = activeWhere(where)

    const countRes = await this.pool.query<{ n: number }>(
      `SELECT COUNT(*)::int AS n FROM cars WHERE ${sql}`,
      params,
    )
    const totalDocs = countRes.rows[0].n

    const offset = (page - 1) * limit
    const order = parseSort(sort)
    // сначала берём страницу, потом только для неё считаем рыночную медиану похожих авто
    // (та же марка/модель, год ±1, минимум 3 объявления) — дёшево даже на большой таблице
    const docsRes = await this.pool.query<Car>(
      `WITH page AS (
         SELECT ${SELECT_COLS} FROM cars WHERE ${sql} ORDER BY ${order}
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}
       )
       SELECT page.*, (
         SELECT CASE WHEN COUNT(*) >= 3
                THEN ROUND(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY m.price_zl))::int END
         FROM cars m
         WHERE m.is_active AND m.brand = page.brand AND m.model = page.model
           AND m.year BETWEEN page.year - 1 AND page.year + 1
       ) AS market_median
       FROM page ORDER BY ${order}`,
      [...params, limit, offset],
    )

    const totalPages = Math.max(1, Math.ceil(totalDocs / limit))
    const hasPrevPage = page > 1
    const hasNextPage = page < totalPages && docsRes.rows.length > 0

    return {
      docs: docsRes.rows,
      totalDocs,
      limit,
      page,
      totalPages,
      hasNextPage,
      hasPrevPage,
      nextPage: hasNextPage ? page + 1 : null,
      prevPage: hasPrevPage ? page - 1 : null,
      pagingCounter: totalDocs === 0 ? 0 : offset + 1,
    }
  }

  // карточка объявления — отдаём и снятые, чтобы старые ссылки из истории чата не ломались
  async findByCarId(carId: string): Promise<(Car & { is_active: boolean }) | null> {
    const res = await this.pool.query<Car & { is_active: boolean }>(
      `SELECT ${SELECT_COLS}, is_active, (
         SELECT CASE WHEN COUNT(*) >= 3
                THEN ROUND(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY m.price_zl))::int END
         FROM cars m
         WHERE m.is_active AND m.brand = cars.brand AND m.model = cars.model
           AND m.year BETWEEN cars.year - 1 AND cars.year + 1
       ) AS market_median
       FROM cars WHERE car_id = $1`,
      [carId],
    )
    return res.rows[0] ?? null
  }

  async priceStats(where: CarWhere = {}): Promise<PriceStats> {
    const { sql, params } = activeWhere(where)
    const res = await this.pool.query<PriceStats>(
      `SELECT COUNT(*)::int AS "count",
              ROUND(AVG(price_zl))::int AS "avgPrice",
              MIN(price_zl)::int AS "minPrice",
              MAX(price_zl)::int AS "maxPrice",
              ROUND(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY price_zl))::int AS "medianPrice",
              ROUND(AVG(mileage_km))::int AS "avgMileage",
              ROUND(AVG(year))::int AS "avgYear"
       FROM cars WHERE ${sql}`,
      params,
    )
    return res.rows[0]
  }

  // параметризованная multi-row вставка (seed / cron-импорт)
  async bulkInsert(cars: NewCar[]): Promise<void> {
    if (!cars.length) return
    const n = INSERT_COLS.length
    const values: string[] = []
    const params: unknown[] = []
    cars.forEach((c, r) => {
      const base = r * n
      values.push(`(${INSERT_COLS.map((_, k) => `$${base + k + 1}`).join(',')})`)
      params.push(...rowValues(c))
    })
    await this.pool.query(
      `INSERT INTO cars (${INSERT_COLS.join(',')}) VALUES ${values.join(',')}
       ON CONFLICT DO NOTHING`,
      params,
    )
  }

  /** Имитация «объявление снято/продано»: случайные активные объявления старше minAgeHours. */
  async deactivateRandom(count: number, minAgeHours = 24): Promise<number> {
    const res = await this.pool.query(
      `UPDATE cars SET is_active = false, updated_at = now()
       WHERE id IN (
         SELECT id FROM cars
         WHERE is_active AND published_at < now() - make_interval(hours => $2)
         ORDER BY random() LIMIT $1
       )`,
      [count, minAgeHours],
    )
    return res.rowCount ?? 0
  }

  async meta(): Promise<CarsMeta> {
    const res = await this.pool.query<CarsMeta>(
      `SELECT COUNT(*) FILTER (WHERE is_active)::int AS active,
              COUNT(*) FILTER (WHERE published_at > now() - interval '24 hours')::int AS "addedLast24h",
              COUNT(*) FILTER (WHERE NOT is_active AND updated_at > now() - interval '24 hours')::int
                AS "soldLast24h",
              COUNT(DISTINCT brand)::int AS brands,
              MAX(published_at) AS "lastPublishedAt"
       FROM cars`,
    )
    return res.rows[0]
  }

  async countActive(): Promise<number> {
    const res = await this.pool.query<{ n: number }>(
      'SELECT COUNT(*)::int AS n FROM cars WHERE is_active',
    )
    return res.rows[0].n
  }
  // ───────────────────────── zdjęcia

  /** Ogłoszenia bez lokalnego zdjęcia (stare placeholdery, import z cars-data.sql). */
  async withoutLocalImage(limit: number) {
    const res = await this.pool.query<{
      car_id: string
      brand: string
      model: string
      generation: string | null
      year: number
      body_type: string | null
      color: string
      description: string | null
    }>(
      `SELECT car_id, brand, model, generation, year, body_type, color, description FROM cars
       WHERE image IS NULL OR (image NOT LIKE '/car-models/%' AND image NOT LIKE '/car-cards-dark/%')
       ORDER BY id LIMIT $1`,
      [limit],
    )
    return res.rows
  }

  /** Zapis zdjęć paczką; kolor/nadwozie z dopasowanego zdjęcia (opis aktualizowany razem z kolorem). */
  async applyImages(
    rows: { car_id: string; image: string; color: string; body_type: string | null }[],
  ): Promise<void> {
    if (!rows.length) return
    const colorRe = `kolor (${COLOR_VALUES.join('|')})`
    await this.pool.query(
      `UPDATE cars c SET image = u.image,
              body_type = COALESCE(u.body_type, c.body_type),
              doors = CASE WHEN u.body_type IS NULL OR u.body_type = c.body_type THEN c.doors
                           WHEN u.body_type IN ('coupe','kabriolet') THEN 2
                           WHEN u.body_type = 'sedan' THEN 4 ELSE 5 END,
              description = CASE WHEN u.color = c.color THEN c.description
                                 ELSE regexp_replace(c.description, $5, 'kolor ' || u.color) END,
              color = u.color
       FROM unnest($1::text[], $2::text[], $3::text[], $4::text[]) AS u(car_id, image, color, body_type)
       WHERE c.car_id = u.car_id`,
      [
        rows.map((r) => r.car_id),
        rows.map((r) => r.image),
        rows.map((r) => r.color),
        rows.map((r) => r.body_type),
        colorRe,
      ],
    )
  }

  // ───────────────────────── ceny

  /**
   * Cron: część sprzedających obniża cenę (3–10%). Zwraca obniżki — do powiadomień
   * użytkowników, którzy mają ogłoszenie w ulubionych.
   */
  async randomPriceDrops(count: number) {
    const res = await this.pool.query<{ car_id: string; name: string; old_price: number; new_price: number }>(
      `WITH picked AS (
         SELECT car_id, price_zl FROM cars
         WHERE is_active AND published_at < now() - interval '24 hours'
         ORDER BY random() LIMIT $1
       ), upd AS (
         UPDATE cars c
         SET previous_price_zl = c.price_zl,
             price_zl = GREATEST(500, ROUND(c.price_zl * (0.90 + random() * 0.07) / 100) * 100)::int,
             updated_at = now()
         FROM picked p WHERE c.car_id = p.car_id
         RETURNING c.car_id, c.name, p.price_zl AS old_price, c.price_zl AS new_price
       ), hist AS (
         INSERT INTO price_history (car_id, old_price, new_price, source)
         SELECT car_id, old_price, new_price, 'market' FROM upd
       )
       SELECT * FROM upd`,
      [count],
    )
    return res.rows
  }

  async priceHistory(carId: string): Promise<PriceHistoryPoint[]> {
    const res = await this.pool.query<PriceHistoryPoint>(
      `SELECT old_price, new_price, source, changed_at FROM price_history
       WHERE car_id = $1 ORDER BY changed_at ASC`,
      [carId],
    )
    return res.rows
  }

  /** Nowe aktywne ogłoszenia pasujące do filtra, opublikowane po `since` (alerty). */
  async newMatches(where: CarWhere, since: Date, limit = 5) {
    const { sql, params } = activeWhere(where)
    const res = await this.pool.query<{ car_id: string; name: string; price_zl: number }>(
      `SELECT car_id, name, price_zl FROM cars
       WHERE ${sql} AND published_at > $${params.length + 1}
       ORDER BY published_at DESC LIMIT $${params.length + 2}`,
      [...params, since, limit],
    )
    return res.rows
  }

  async countMatches(where: CarWhere, since?: Date): Promise<number> {
    const { sql, params } = activeWhere(where)
    const extra = since ? ` AND published_at > $${params.length + 1}` : ''
    const res = await this.pool.query<{ n: number }>(
      `SELECT COUNT(*)::int AS n FROM cars WHERE ${sql}${extra}`,
      since ? [...params, since] : params,
    )
    return res.rows[0].n
  }

  // ───────────────────────── panel administratora

  async adminList(q: AdminCarsQuery, pageSize = 25): Promise<AdminCarsPage> {
    const cond: string[] = []
    const params: unknown[] = []
    if (q.status === 'active') cond.push('c.is_active')
    if (q.status === 'inactive') cond.push('NOT c.is_active')
    if (q.body) {
      params.push(q.body)
      cond.push(`c.body_type = $${params.length}`)
    }
    if (q.q) {
      params.push(`%${q.q}%`)
      cond.push(`(c.name ILIKE $${params.length} OR c.car_id ILIKE $${params.length} OR c.city ILIKE $${params.length})`)
    }
    const where = cond.length ? `WHERE ${cond.join(' AND ')}` : ''
    const order = {
      newest: 'c.published_at DESC',
      price_asc: 'c.price_zl ASC',
      price_desc: 'c.price_zl DESC',
      year_desc: 'c.year DESC',
    }[q.sort]
    const total = (await this.pool.query<{ n: number }>(`SELECT COUNT(*)::int AS n FROM cars c ${where}`, params))
      .rows[0].n
    const res = await this.pool.query<AdminCar>(
      `SELECT c.car_id AS "carId", c.name, c.brand, c.model, c.year, c.price_zl, c.previous_price_zl,
              c.mileage_km, c.fuel_type, c.body_type, c.color, c.city, c.image, c.is_active, c.published_at,
              (SELECT COUNT(*)::int FROM favorites f WHERE f.car_id = c.car_id) AS favorites
       FROM cars c ${where}
       ORDER BY ${order}, c.id DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, pageSize, (q.page - 1) * pageSize],
    )
    return { docs: res.rows, total, page: q.page, totalPages: Math.max(1, Math.ceil(total / pageSize)) }
  }

  /** Edycja ogłoszenia; zmiana ceny trafia do historii cen (source = admin). */
  async adminUpdate(carId: string, patch: AdminCarPatch): Promise<boolean> {
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      const cur = await client.query<{ price_zl: number }>(
        'SELECT price_zl FROM cars WHERE car_id = $1 FOR UPDATE',
        [carId],
      )
      if (!cur.rows[0]) {
        await client.query('ROLLBACK')
        return false
      }
      const sets: string[] = []
      const params: unknown[] = []
      const set = (col: string, v: unknown) => {
        params.push(v)
        sets.push(`${col} = $${params.length}`)
      }
      if (patch.price_zl !== undefined && patch.price_zl !== cur.rows[0].price_zl) {
        set('previous_price_zl', cur.rows[0].price_zl)
        set('price_zl', patch.price_zl)
        await client.query(
          `INSERT INTO price_history (car_id, old_price, new_price, source) VALUES ($1, $2, $3, 'admin')`,
          [carId, cur.rows[0].price_zl, patch.price_zl],
        )
      }
      if (patch.mileage_km !== undefined) set('mileage_km', patch.mileage_km)
      if (patch.city !== undefined) set('city', patch.city)
      if (patch.description !== undefined) set('description', patch.description)
      if (patch.is_active !== undefined) set('is_active', patch.is_active)
      if (sets.length) {
        params.push(carId)
        await client.query(
          `UPDATE cars SET ${sets.join(', ')}, updated_at = now() WHERE car_id = $${params.length}`,
          params,
        )
      }
      await client.query('COMMIT')
      return true
    } catch (e) {
      await client.query('ROLLBACK')
      throw e
    } finally {
      client.release()
    }
  }

  /** Usunięcie ogłoszenia (kaskadowo: historia cen, ulubione, powiadomienia). */
  async adminRemove(carId: string): Promise<boolean> {
    const res = await this.pool.query('DELETE FROM cars WHERE car_id = $1', [carId])
    return (res.rowCount ?? 0) > 0
  }
}
