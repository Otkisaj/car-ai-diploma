import { Module } from '@nestjs/common'
import { CarsController } from './cars.controller'
import { CarsService } from './cars.service'
import { CarsRepository } from './cars.repository'
import { CarImagesService } from './car-images.service'

@Module({
  controllers: [CarsController],
  providers: [CarsService, CarsRepository, CarImagesService],
  exports: [CarsRepository, CarImagesService],
})
export class CarsModule {}
