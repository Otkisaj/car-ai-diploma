import { rand, randNumber } from '@ngneat/falso'
import {
  CATALOG,
  CITIES,
  CITY_POPULATION,
  COLORS,
  VARIANTS,
  chooseCarImage,
  displayCarName,
  enginesFor,
  generationsFor,
  trimsFor,
  type BodyType,
  type Engine,
  type FuelType,
  type Transmission,
} from '@car/shared'
import { NewCar } from '../cars/cars.repository'
import { CEPIK_MODELS } from './cepik-calibration'

/**
 * Генератор СИНТЕТИЧЕСКИХ объявлений (mock data).
 *
 * Объявления не берутся ни с каких сервисов объявлений (otomoto и т.п.) — каждое выдумано,
 * но собрано из реальных открытых источников:
 *  - поколения, моторы (объём, л.с.) и комплектации — реальные технические данные (variants.ts);
 *  - частоты моделей, годов выпуска, доли бензин/дизель/электро и объёмов двигателя —
 *    по открытой выборке регистраций б/у авто из CEPiK (cepik-calibration.ts);
 *  - гибриды и LPG CEPiK не различает — их доли заданы явными допущениями ниже;
 *  - пробег зависит от возраста (~15,5 тыс. км/год с разбросом);
 *  - цена = цена нового × амортизация × пробег × мощность относительно средней версии × шум.
 */

const CURRENT_YEAR = new Date().getFullYear()

/** Случайное число с примерно нормальным распределением (сумма трёх равномерных). */
function randAround(mean: number, spread: number): number {
  const u = (Math.random() + Math.random() + Math.random()) / 3 // ~N(0.5, 0.17)
  return mean + (u - 0.5) * 2 * spread
}

function weighted<T>(items: [T, number][]): T {
  const total = items.reduce((s, [, w]) => s + w, 0)
  let r = Math.random() * total
  for (const [item, w] of items) {
    if ((r -= w) <= 0) return item
  }
  return items[items.length - 1][0]
}

const roundTo = (n: number, step: number) => Math.round(n / step) * step

const FEATURES = [
  'klimatyzacja automatyczna',
  'nawigacja',
  'kamera cofania',
  'czujniki parkowania',
  'podgrzewane fotele',
  'tempomat adaptacyjny',
  'Apple CarPlay / Android Auto',
  'światła LED',
  'skórzana tapicerka',
  'hak holowniczy',
  'komplet opon zimowych',
  'bezkluczykowy dostęp',
  'dach panoramiczny',
]

const CONDITION = [
  'Samochód zadbany, serwisowany w ASO.',
  'Pierwszy właściciel w kraju, pełna historia serwisowa.',
  'Bezwypadkowy, garażowany.',
  'Stan techniczny bardzo dobry, drobne ślady użytkowania.',
  'Regularnie serwisowany, wymieniony rozrząd i olej.',
  'Auto sprowadzone, opłacone, gotowe do rejestracji.',
]

const TRANSMISSION_PL: Record<Transmission, string> = {
  Manual: 'manualna',
  Automatic: 'automatyczna',
  'Semi-Automatic': 'półautomatyczna',
}

export interface MakeCarOptions {
  /** уникальный идентификатор объявления; seed — `mock-<i>`, cron — случайный */
  carId: string
  /** не używane (dawniej: numer zdjęcia loremflickr); zdjęcia dobiera chooseCarImage */
  imageLock?: number
  /** дата публикации; по умолчанию — случайная за последние 60 дней */
  publishedAt?: Date
}

/** Частоты сплющены (степень 0.75) + «пол», чтобы редкие модели (Tesla, Mustang) тоже встречались. */
const MODEL_POOL: [[string, string], number][] = Object.entries(CATALOG).flatMap(([brand, b]) =>
  Object.keys(b.models).map(
    (model): [[string, string], number] => [
      [brand, model],
      Math.pow(CEPIK_MODELS[`${brand}/${model}`]?.n ?? 0, 0.75) + 4,
    ],
  ),
)

/** Доля гибридов среди «бензиновых» регистраций (CEPiK их не выделяет) — допущение. */
const HYBRID_SHARE: Record<string, number> = { toyota: 0.55, honda: 0.3 }
/** Доля машин с газовой установкой (LPG) среди бензиновых старше 5 лет — допущение. */
const LPG_SHARE = 0.14

const FUEL_CLASS = {
  benzyna: 'benzyna',
  hybryda: 'benzyna',
  diesel: 'diesel',
  elektryczny: 'elektryczny',
} as const

function pickYear(brand: string, model: string): number {
  const stats = CEPIK_MODELS[`${brand}/${model}`]
  const candidates: [number, number][] = []
  for (let y = 2005; y <= CURRENT_YEAR; y++) {
    if (!generationsFor(brand, model, y).length || !enginesFor(brand, model, y).length) continue
    const age = CURRENT_YEAR - y
    // CEPiK — регистрации б/у машин; свежих (0–1 год) на вторичном рынке мало, но они есть
    candidates.push([y, (stats?.years[y] ?? 0) + (age < 2 ? 2 : 1)])
  }
  return weighted(candidates)
}

function pickEngine(brand: string, model: string, year: number): Engine {
  const engines = enginesFor(brand, model, year)
  const stats = CEPIK_MODELS[`${brand}/${model}`]
  const fuelTotal = stats ? stats.fuel.benzyna + stats.fuel.diesel + stats.fuel.elektryczny : 0
  const hasHybrid = engines.some((e) => e[1] === 'hybryda')
  const hybridShare = HYBRID_SHARE[brand] ?? (year >= 2020 ? 0.2 : 0.1)
  const cm3Count = (cls: string, c: number) =>
    [c - 100, c, c + 100].reduce(
      (s, b) => s + (stats?.cm3[`${cls}|${Math.round(b / 100) * 100}`] ?? 0),
      0,
    )

  // вес двигателя = доля его типа топлива у модели × доля похожего объёма (±100 см³) в CEPiK
  const items = engines.map((e): [Engine, number] => {
    const [, fuel, cm3] = e
    const cls = FUEL_CLASS[fuel]
    const classShare = fuelTotal ? (stats!.fuel[cls] + 1) / (fuelTotal + 3) : 1 / 3
    let split = 1
    if (fuel === 'hybryda') split = hybridShare
    else if (fuel === 'benzyna' && hasHybrid) split = 1 - hybridShare
    const peers = engines.filter(
      (x) => FUEL_CLASS[x[1]] === cls && (x[1] === 'hybryda') === (fuel === 'hybryda'),
    )
    const own = cm3Count(cls, cm3) + 1
    const all = peers.reduce((s, x) => s + cm3Count(cls, x[2]) + 1, 0)
    return [e, classShare * split * (own / all) + 0.002]
  })
  return weighted(items)
}

export function makeCar({ carId, publishedAt }: MakeCarOptions): NewCar {
  const [brand, model] = weighted(MODEL_POOL)
  const spec = CATALOG[brand].models[model]

  const year = pickYear(brand, model)
  const age = Math.max(0, CURRENT_YEAR - year)
  // на стыке поколений в один год может продаваться и старое, и новое
  const [generation, , , genBody] = rand([...generationsFor(brand, model, year)])
  const [engineLabel, engineFuel, engineCm3, horsepower] = pickEngine(brand, model, year)

  const fuel: FuelType =
    engineFuel === 'benzyna' && age > 5 && Math.random() < LPG_SHARE ? 'lpg' : engineFuel
  const version = fuel === 'lpg' ? `${engineLabel} LPG` : engineLabel

  const mileage =
    age === 0
      ? randNumber({ min: 5, max: 15000 })
      : roundTo(Math.max(1000, age * randAround(15500, 8000)), 100)

  const transmission: Transmission =
    fuel === 'elektryczny' || fuel === 'hybryda'
      ? 'Automatic'
      : weighted<Transmission>([
          ['Manual', spec.premium ? 2 : age > 8 ? 8 : 5],
          ['Automatic', spec.premium ? 8 : age > 8 ? 2 : 5],
          ['Semi-Automatic', 1],
        ])

  // zdjęcie modelu/generacji (jeśli jest): kolor i nadwozie ogłoszenia = te ze zdjęcia,
  // inaczej ilustracja nadwozia w wylosowanym kolorze
  const picture = chooseCarImage({
    carId,
    brand,
    model,
    generation,
    year,
    body_type: rand([...(genBody ?? spec.body)]),
    color: rand([...COLORS]).pl,
  })
  const body = picture.body_type as BodyType
  const doors =
    body === 'coupe' || body === 'kabriolet'
      ? 2
      : body === 'hatchback'
        ? rand([3, 5, 5])
        : body === 'sedan'
          ? 4
          : 5

  const trims = trimsFor(brand, year)
  const trim = trims.length ? rand([...trims])[0] : null

  // амортизация: −15% за первый год и −10% за каждый следующий, поправка на пробег,
  // на мощность относительно «средней» версии модели, шум ±12%
  const hps = VARIANTS[`${brand}/${model}`].engines.map((e) => e[3]).sort((a, b) => a - b)
  const medianHp = hps[Math.floor(hps.length / 2)]
  const powerFactor = Math.min(1.5, Math.max(0.75, Math.sqrt(horsepower / medianHp)))
  const depreciation = age === 0 ? 1 : 0.85 * Math.pow(0.9, age - 1)
  const mileageFactor = Math.max(0.55, 1 - (mileage / 400000) * 0.35)
  const price = Math.max(
    3500,
    roundTo(spec.newPrice * depreciation * mileageFactor * powerFactor * randAround(1, 0.12), 100),
  )

  const color = { pl: picture.color ?? 'srebrny' }
  const city = weighted(CITIES.map((c): [string, number] => [c, Math.sqrt(CITY_POPULATION[c])]))
  const features = Array.from(
    new Set(Array.from({ length: randNumber({ min: 2, max: 5 }) }, () => rand(FEATURES))),
  )
  const title = displayCarName(brand, model)
  const engineText =
    fuel === 'elektryczny'
      ? `Napęd elektryczny ${version}, ${horsepower} KM`
      : `Silnik ${version} (${engineCm3} cm3, ${horsepower} KM), paliwo: ${fuel}`

  return {
    carId,
    // «оригинальное объявление» — страница нашего вымышленного сервиса /listing/<carId>
    link: `/listing/${carId}`,
    // «Volkswagen Golf VII 1.6 TDI 115 KM Comfortline» — как в заголовках реальных объявлений
    name: [title, generation, engineLabel, `${horsepower} KM`, fuel === 'lpg' ? 'LPG' : null, trim]
      .filter(Boolean)
      .join(' '),
    price_zl: price,
    year,
    color: color.pl,
    horsepower,
    engine_volume_cm3: engineCm3,
    mileage_km: mileage,
    brand,
    model,
    description:
      `${title} generacji ${generation} z ${year} roku${trim ? `, wersja wyposażenia ${trim}` : ''}. ` +
      `${engineText}, skrzynia ${TRANSMISSION_PL[transmission]}, ` +
      `przebieg ${mileage.toLocaleString('pl-PL')} km, kolor ${color.pl}. ` +
      `${rand(CONDITION)} Wyposażenie: ${features.join(', ')}. Lokalizacja: ${city}.`,
    fuel_type: fuel,
    doors,
    body_type: body,
    transmission,
    image: picture.image,
    city,
    published_at:
      publishedAt ?? new Date(Date.now() - randNumber({ min: 0, max: 60 * 24 * 60 }) * 60_000),
    generation,
    version,
    trim,
  }
}
