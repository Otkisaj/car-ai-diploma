import { ConfigService } from '@nestjs/config'
import { Pool } from 'pg'
import { PG_POOL } from './database.constants'

export const pgPoolProvider = {
  provide: PG_POOL,
  inject: [ConfigService],
  useFactory: (config: ConfigService) =>
    new Pool({ connectionString: config.get<string>('DATABASE_URL'), max: 10 }),
}
