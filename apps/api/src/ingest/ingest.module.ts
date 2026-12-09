import { Module } from '@nestjs/common'
import { ScheduleModule } from '@nestjs/schedule'
import { CarsModule } from '../cars/cars.module'
import { UsersModule } from '../users/users.module'
import { AccountModule } from '../account/account.module'
import { IngestController } from './ingest.controller'
import { IngestService } from './ingest.service'
import { LISTING_SOURCE, MockListingSource } from './listing-source'

@Module({
  imports: [ScheduleModule.forRoot(), CarsModule, UsersModule, AccountModule],
  controllers: [IngestController],
  providers: [IngestService, { provide: LISTING_SOURCE, useClass: MockListingSource }],
})
export class IngestModule {}
