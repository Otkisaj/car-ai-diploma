import { Module } from '@nestjs/common'
import { CarsModule } from '../cars/cars.module'
import { AccountModule } from '../account/account.module'
import { AdminController } from './admin.controller'
import { AdminRepository } from './admin.repository'
import { AdminService } from './admin.service'

@Module({
  imports: [CarsModule, AccountModule],
  controllers: [AdminController],
  providers: [AdminRepository, AdminService],
})
export class AdminModule {}
