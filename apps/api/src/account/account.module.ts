import { Module } from '@nestjs/common'
import { CarsModule } from '../cars/cars.module'
import { AccountController } from './account.controller'
import { AccountRepository } from './account.repository'
import { AccountService } from './account.service'

@Module({
  imports: [CarsModule],
  controllers: [AccountController],
  providers: [AccountRepository, AccountService],
  exports: [AccountService],
})
export class AccountModule {}
