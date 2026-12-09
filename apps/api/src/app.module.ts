import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { validateEnv } from './config/env'
import { DatabaseModule } from './database/database.module'
import { CarsModule } from './cars/cars.module'
import { AuthModule } from './auth/auth.module'
import { ChatsModule } from './chats/chats.module'
import { IngestModule } from './ingest/ingest.module'
import { AnalyticsModule } from './analytics/analytics.module'
import { AccountModule } from './account/account.module'
import { AdminModule } from './admin/admin.module'
import { AppController } from './app.controller'

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    DatabaseModule,
    CarsModule,
    AuthModule,
    ChatsModule,
    IngestModule,
    AnalyticsModule,
    AccountModule,
    AdminModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
