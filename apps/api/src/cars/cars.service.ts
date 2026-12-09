import { Injectable, NotFoundException } from '@nestjs/common'
import { CarSearchRequest, PaginatedCars, PriceStats, PriceStatsRequest } from '@car/shared'
import { CarsRepository } from './cars.repository'

// жёсткий потолок, чтобы клиент (или LLM) не вытянул всю таблицу одним запросом
const MAX_LIMIT = 50

@Injectable()
export class CarsService {
  constructor(private readonly cars: CarsRepository) {}

  search(req: CarSearchRequest): Promise<PaginatedCars> {
    const limit = Math.min(req.limit ?? 10, MAX_LIMIT)
    return this.cars.search(req.where ?? {}, limit, req.page ?? 1, req.sort)
  }

  stats(req: PriceStatsRequest): Promise<PriceStats> {
    return this.cars.priceStats(req.where ?? {})
  }

  priceHistory(carId: string) {
    return this.cars.priceHistory(carId)
  }

  meta() {
    return this.cars.meta()
  }

  async getOne(carId: string) {
    const car = await this.cars.findByCarId(carId)
    if (!car) throw new NotFoundException('Listing not found')
    return car
  }
}
