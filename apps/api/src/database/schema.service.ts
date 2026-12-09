import { Inject, Injectable } from '@nestjs/common'
import { Pool } from 'pg'
import { PG_POOL } from './database.constants'
import { SCHEMA_SQL } from './schema.sql'

@Injectable()
export class SchemaService {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async ensure() {
    await this.pool.query(SCHEMA_SQL)
  }
}
