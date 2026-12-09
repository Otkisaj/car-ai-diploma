import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import { Pool } from 'pg'
import { AppModule } from '../app.module'
import { UsersService } from '../users/users.service'
import { CarsRepository } from '../cars/cars.repository'
import { PG_POOL } from '../database/database.constants'
import { makeCar } from './mock-car'

// SEED_FRESH=true (дефолт): вайп + пересид (локально). SEED_FRESH=false (docker): идемпотентно —
// сидим машины только если коллекция пуста. Схему создаёт DatabaseModule.onModuleInit (DDL).
async function main() {
  process.env.SEED_PROCESS = 'true' // не запускать cron-планировщик внутри сид-скрипта
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] })
  const users = app.get(UsersService)
  const cars = app.get(CarsRepository)
  const pool = app.get<Pool>(PG_POOL)

  const email = process.env.ADMIN_EMAIL
  const password = process.env.ADMIN_PASSWORD
  if (email && password) {
    await users.upsertAdmin(email, password)
    console.log(`[seed] admin ${email} ready`)
  } else {
    console.warn('[seed] ADMIN_EMAIL/ADMIN_PASSWORD not set — skipping admin')
  }

  const COUNT = Number(process.env.SEED_COUNT ?? 1000)
  const BATCH = 50
  const FRESH = process.env.SEED_FRESH !== 'false'

  if (FRESH) {
    // CASCADE: ulubione, historia cen i powiadomienia odnoszą się do ogłoszeń
    await pool.query('TRUNCATE cars RESTART IDENTITY CASCADE')
    console.log('[seed] cleared cars (SEED_FRESH)')
  } else {
    const { rows } = await pool.query<{ n: number }>('SELECT COUNT(*)::int AS n FROM cars')
    if (rows[0].n > 0) {
      console.log(`[seed] cars already present (${rows[0].n}) — skipping`)
      await app.close()
      return
    }
    console.log('[seed] cars empty — seeding')
  }

  for (let start = 0; start < COUNT; start += BATCH) {
    const size = Math.min(BATCH, COUNT - start)
    await cars.bulkInsert(Array.from({ length: size }, (_, k) => makeCar({ carId: `mock-${start + k}`, imageLock: start + k })))
    console.log(`[seed] ${start + size}/${COUNT}`)
  }

  console.log('[seed] done')
  await app.close()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
