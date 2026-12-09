import { randomUUID } from 'crypto'
import { randNumber } from '@ngneat/falso'
import { NewCar } from '../cars/cars.repository'
import { makeCar } from '../seed/mock-car'

/**
 * Источник объявлений для периодического импорта.
 *
 * Абстракция нужна, чтобы в будущем подменить синтетический источник на легальный
 * (официальный API партнёра, CSV-выгрузка дилера и т.п.), не трогая планировщик и БД.
 * Скрейпинг чужих сервисов (otomoto и др.) сознательно не используется — правовые ограничения.
 */
export interface ListingSource {
  readonly name: string
  fetchNew(count: number): Promise<NewCar[]>
}

/** Синтетический «рынок»: каждый вызов генерирует новые объявления «опубликованные сейчас». */
export class MockListingSource implements ListingSource {
  readonly name = 'mock'

  async fetchNew(count: number): Promise<NewCar[]> {
    const now = Date.now()
    return Array.from({ length: count }, () =>
      makeCar({
        carId: `mock-${randomUUID().slice(0, 8)}`,
        imageLock: randNumber({ min: 1, max: 100000 }),
        // в пределах последнего интервала, чтобы «новые» объявления не были одномоментными
        publishedAt: new Date(now - randNumber({ min: 0, max: 30 }) * 60_000),
      }),
    )
  }
}

export const LISTING_SOURCE = Symbol('LISTING_SOURCE')
