import {
  CATALOG,
  CITIES,
  CarSearchParamsSchema,
  VARIANTS,
  enginesFor,
  generationsFor,
  toCarWhere,
  toSort,
} from '@car/shared'
import { buildWhere } from '../cars/car-where.translator'
import { makeCar } from './mock-car'
import { CEPIK_MODELS } from './cepik-calibration'

describe('makeCar (synthetic listings)', () => {
  const cars = Array.from({ length: 2000 }, (_, i) => makeCar({ carId: `t-${i}`, imageLock: i }))

  it('brand/model/body are consistent with the catalog', () => {
    for (const c of cars) {
      const spec = CATALOG[c.brand].models[c.model]
      expect(spec).toBeDefined()
      expect(spec.body).toContain(c.body_type)
    }
  })

  it('every catalog model has real generations and engines', () => {
    for (const [brand, b] of Object.entries(CATALOG)) {
      for (const model of Object.keys(b.models)) {
        const v = VARIANTS[`${brand}/${model}`]
        expect(v?.gens.length).toBeGreaterThan(0)
        expect(v?.engines.length).toBeGreaterThan(0)
        if (b.models[model].electricOnly) expect(v.engines.every((e) => e[1] === 'elektryczny')).toBe(true)
      }
    }
  })

  it('year, generation and engine version are consistent (no "Dacia Jogger 2005")', () => {
    for (const c of cars) {
      const gens = generationsFor(c.brand, c.model, c.year).map((g) => g[0])
      expect(gens).toContain(c.generation)
      const engine = enginesFor(c.brand, c.model, c.year).find(
        (e) => (c.version === e[0] || c.version === `${e[0]} LPG`) && c.horsepower === e[3],
      )
      expect(engine).toBeDefined()
      expect(c.horsepower).toBe(engine![3])
      expect(c.engine_volume_cm3).toBe(engine![2])
      expect(c.fuel_type === 'lpg' ? 'benzyna' : c.fuel_type).toBe(engine![1])
      expect(c.name).toContain(`${c.generation} ${engine![0]} ${c.horsepower} KM`)
    }
  })

  it('model frequencies follow CEPiK registrations (Golf far more common than Z4)', () => {
    const count = (b: string, m: string) => cars.filter((c) => c.brand === b && c.model === m).length
    expect(CEPIK_MODELS['volkswagen/golf'].n).toBeGreaterThan(CEPIK_MODELS['bmw/z4'].n)
    expect(count('volkswagen', 'golf')).toBeGreaterThan(count('bmw', 'z4'))
    // но редкие модели тоже присутствуют
    expect(cars.some((c) => c.brand === 'tesla')).toBe(true)
  })

  it('every city (incl. Słupsk) has listings, Warszawa the most', () => {
    const count = (city: string) => cars.filter((c) => c.city === city).length
    for (const city of CITIES) expect(count(city)).toBeGreaterThan(0)
    expect(count('Warszawa')).toBeGreaterThan(count('Słupsk'))
  })

  it('electric cars have no engine volume and automatic gearbox', () => {
    for (const c of cars.filter((c) => c.fuel_type === 'elektryczny')) {
      expect(c.engine_volume_cm3).toBe(0)
      expect(c.transmission).toBe('Automatic')
    }
  })

  it('older cars are on average cheaper and have higher mileage', () => {
    const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
    const now = new Date().getFullYear()
    const young = cars.filter((c) => now - c.year <= 3)
    const old = cars.filter((c) => now - c.year >= 12)
    expect(avg(old.map((c) => c.price_zl))).toBeLessThan(avg(young.map((c) => c.price_zl)))
    expect(avg(old.map((c) => c.mileage_km))).toBeGreaterThan(avg(young.map((c) => c.mileage_km)))
  })

  it('links point to our own (fictional) listing page, not a real marketplace', () => {
    expect(cars[0].link).toBe('/listing/t-0')
  })
})

describe('toCarWhere (LLM tool params → safe CarWhere)', () => {
  it('maps flat params to operators', () => {
    const p = CarSearchParamsSchema.parse({
      brands: ['bmw', 'audi'],
      priceMax: 50000,
      yearMin: 2015,
      fuelTypes: ['diesel'],
      transmission: 'Automatic',
      model: ' Seria 3 ',
    })
    expect(toCarWhere(p)).toEqual({
      brand: { in: ['bmw', 'audi'] },
      model: { contains: 'seria 3' },
      fuel_type: { in: ['diesel'] },
      transmission: { equals: 'Automatic' },
      year: { greater_than_or_equal: 2015 },
      price_zl: { less_than_or_equal: 50000 },
    })
  })

  it('null values (sent by some models) are ignored', () => {
    const p = CarSearchParamsSchema.parse({ brands: null, priceMax: null, colors: null })
    expect(toCarWhere(p)).toEqual({})
    expect(toSort(p)).toBe('-year')
  })

  it('city: diacritics and case are normalized ("slupsk" → "Słupsk")', () => {
    for (const input of ['slupsk', 'SŁUPSK', ' Słupsk ']) {
      expect(toCarWhere(CarSearchParamsSchema.parse({ city: input }))).toEqual({
        city: { contains: 'Słupsk' },
      })
    }
    expect(toCarWhere(CarSearchParamsSchema.parse({ city: 'lodz' }))).toEqual({ city: { contains: 'Łódź' } })
  })

  it('rejects brands outside the catalog', () => {
    expect(CarSearchParamsSchema.safeParse({ brands: ['lada'] }).success).toBe(false)
  })

  it('produces SQL the translator accepts', () => {
    const where = toCarWhere(CarSearchParamsSchema.parse({ brands: ['toyota'], mileageMax: 100000 }))
    expect(buildWhere(where)).toEqual({
      sql: 'brand = ANY($1) AND mileage_km <= $2',
      params: [['toyota'], 100000],
    })
  })
})
