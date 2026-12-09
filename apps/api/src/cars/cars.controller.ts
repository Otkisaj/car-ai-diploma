import { Body, Controller, Get, Param, Post } from '@nestjs/common'
import {
  CarSearchRequest,
  CarSearchRequestSchema,
  PriceStatsRequest,
  PriceStatsRequestSchema,
} from '@car/shared'
import { ZodValidationPipe } from '../common/zod-validation.pipe'
import { CarsService } from './cars.service'

@Controller('cars')
export class CarsController {
  constructor(private readonly cars: CarsService) {}

  @Post('search')
  search(@Body(new ZodValidationPipe(CarSearchRequestSchema)) body: CarSearchRequest) {
    return this.cars.search(body)
  }

  @Post('stats')
  stats(@Body(new ZodValidationPipe(PriceStatsRequestSchema)) body: PriceStatsRequest) {
    return this.cars.stats(body)
  }

  @Get('meta')
  meta() {
    return this.cars.meta()
  }

  @Get(':carId/price-history')
  priceHistory(@Param('carId') carId: string) {
    return this.cars.priceHistory(carId)
  }

  @Get(':carId')
  getOne(@Param('carId') carId: string) {
    return this.cars.getOne(carId)
  }
}
