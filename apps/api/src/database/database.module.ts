import { Global, Inject, Module, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { Pool } from 'pg'
import { PG_POOL } from './database.constants'
import { pgPoolProvider } from './database.providers'
import { SchemaService } from './schema.service'

@Global()
@Module({
  providers: [pgPoolProvider, SchemaService],
  exports: [pgPoolProvider],
})
export class DatabaseModule implements OnModuleInit, OnModuleDestroy {
  constructor(
    @Inject(PG_POOL) private readonly pool: Pool,
    private readonly schema: SchemaService,
  ) {}

  async onModuleInit() {
    await this.schema.ensure()
  }

  async onModuleDestroy() {
    await this.pool.end()
  }
}
