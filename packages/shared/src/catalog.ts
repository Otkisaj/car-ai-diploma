/**
 * Справочник (каталог) значений, общий для генератора моков (api) и AI-инструментов (web).
 *
 * Значения хранятся на польском в нижнем регистре — так они лежат в БД. Благодаря тому, что
 * инструмент поиска для LLM использует эти же значения как enum, модели не нужно «угадывать»
 * польские слова: она выбирает из фиксированного списка.
 *
 * ВНИМАНИЕ: все данные выдуманные (синтетические), никакие реальные объявления не используются.
 */

export const BODY_TYPES = [
  'sedan',
  'kombi',
  'suv',
  'hatchback',
  'coupe',
  'kabriolet',
  'minivan',
  'dostawczy',
] as const
export type BodyType = (typeof BODY_TYPES)[number]

export const FUEL_TYPES = ['benzyna', 'diesel', 'hybryda', 'elektryczny', 'lpg'] as const
export type FuelType = (typeof FUEL_TYPES)[number]

export const TRANSMISSIONS = ['Manual', 'Automatic', 'Semi-Automatic'] as const
export type Transmission = (typeof TRANSMISSIONS)[number]

/** Цвет: `pl` пишется в БД, `en` — ключевое слово для loremflickr. */
export const COLORS = [
  { pl: 'czarny', en: 'black' },
  { pl: 'biały', en: 'white' },
  { pl: 'srebrny', en: 'silver' },
  { pl: 'szary', en: 'gray' },
  { pl: 'czerwony', en: 'red' },
  { pl: 'niebieski', en: 'blue' },
  { pl: 'granatowy', en: 'navy' },
  { pl: 'zielony', en: 'green' },
  { pl: 'brązowy', en: 'brown' },
  { pl: 'beżowy', en: 'beige' },
  { pl: 'żółty', en: 'yellow' },
  { pl: 'pomarańczowy', en: 'orange' },
  { pl: 'bordowy', en: 'maroon' },
] as const
export const COLOR_VALUES = COLORS.map((c) => c.pl) as unknown as readonly [
  (typeof COLORS)[number]['pl'],
  ...(typeof COLORS)[number]['pl'][],
]

/**
 * Города и их население (тыс., ГУС, округлённо). Объявления распределяются пропорционально
 * √населения: в Варшаве больше всего, но и в Słupsku / Koszalinie их достаточно для поиска.
 */
export const CITY_POPULATION = {
  Warszawa: 1860,
  Kraków: 800,
  Wrocław: 674,
  Łódź: 655,
  Poznań: 540,
  Gdańsk: 486,
  Szczecin: 391,
  Bydgoszcz: 330,
  Lublin: 332,
  Białystok: 292,
  Katowice: 280,
  Gdynia: 243,
  Rzeszów: 198,
  Toruń: 196,
  Kielce: 186,
  Olsztyn: 170,
  Opole: 127,
  Koszalin: 105,
  Słupsk: 88,
} as const
export type City = keyof typeof CITY_POPULATION
export const CITIES = Object.keys(CITY_POPULATION) as City[]

const fold = (s: string) =>
  s
    .toLowerCase()
    .replace(/ł/g, 'l')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()

/** "slupsk", "SŁUPSK", " Slupsk " → "Słupsk"; неизвестный город возвращается как есть. */
export function normalizeCity(input: string): string {
  const f = fold(input)
  return CITIES.find((c) => fold(c) === f) ?? input.trim()
}

export interface ModelSpec {
  /** допустимые типы кузова этой модели */
  body: BodyType[]
  /** ориентировочная цена нового авто, zł — база для расчёта цены б/у */
  newPrice: number
  /** премиум-модели: выше мощность, чаще автомат */
  premium?: boolean
  /** только электро (напр. tesla) */
  electricOnly?: boolean
  // годы выпуска, поколения и моторы — в variants.ts (генератор не создаст «Dacia Jogger 2005»)
}

export interface BrandSpec {
  /** как показывать в UI ("BMW", "Mercedes-Benz") */
  label: string
  models: Record<string, ModelSpec>
}

export const CATALOG: Record<string, BrandSpec> = {
  audi: {
    label: 'Audi',
    models: {
      a3: { body: ['hatchback', 'sedan'], newPrice: 140000, premium: true },
      a4: { body: ['sedan', 'kombi'], newPrice: 190000, premium: true },
      a6: { body: ['sedan', 'kombi'], newPrice: 260000, premium: true },
      q3: { body: ['suv'], newPrice: 180000, premium: true },
      q5: { body: ['suv'], newPrice: 250000, premium: true },
      q7: { body: ['suv'], newPrice: 380000, premium: true },
    },
  },
  bmw: {
    label: 'BMW',
    models: {
      'seria 1': { body: ['hatchback'], newPrice: 140000, premium: true },
      'seria 3': { body: ['sedan', 'kombi'], newPrice: 200000, premium: true },
      'seria 5': { body: ['sedan', 'kombi'], newPrice: 280000, premium: true },
      x1: { body: ['suv'], newPrice: 190000, premium: true },
      x3: { body: ['suv'], newPrice: 260000, premium: true },
      x5: { body: ['suv'], newPrice: 400000, premium: true },
      z4: { body: ['kabriolet'], newPrice: 260000, premium: true },
    },
  },
  'mercedes-benz': {
    label: 'Mercedes-Benz',
    models: {
      'klasa a': { body: ['hatchback', 'sedan'], newPrice: 150000, premium: true },
      'klasa c': { body: ['sedan', 'kombi', 'coupe'], newPrice: 210000, premium: true },
      'klasa e': { body: ['sedan', 'kombi'], newPrice: 290000, premium: true },
      glc: { body: ['suv'], newPrice: 280000, premium: true },
      'klasa v': { body: ['minivan'], newPrice: 300000, premium: true },
    },
  },
  volkswagen: {
    label: 'Volkswagen',
    models: {
      golf: { body: ['hatchback', 'kombi'], newPrice: 115000 },
      passat: { body: ['sedan', 'kombi'], newPrice: 160000 },
      polo: { body: ['hatchback'], newPrice: 85000 },
      tiguan: { body: ['suv'], newPrice: 165000 },
      touran: { body: ['minivan'], newPrice: 140000 },
      'id.3': { body: ['hatchback'], newPrice: 165000, electricOnly: true },
    },
  },
  toyota: {
    label: 'Toyota',
    models: {
      corolla: { body: ['hatchback', 'sedan', 'kombi'], newPrice: 110000 },
      yaris: { body: ['hatchback'], newPrice: 80000 },
      rav4: { body: ['suv'], newPrice: 170000 },
      'c-hr': { body: ['suv'], newPrice: 135000 },
      camry: { body: ['sedan'], newPrice: 175000 },
    },
  },
  skoda: {
    label: 'Škoda',
    models: {
      octavia: { body: ['hatchback', 'kombi'], newPrice: 115000 },
      fabia: { body: ['hatchback', 'kombi'], newPrice: 75000 },
      superb: { body: ['sedan', 'kombi'], newPrice: 165000 },
      kodiaq: { body: ['suv'], newPrice: 175000 },
      karoq: { body: ['suv'], newPrice: 135000 },
    },
  },
  ford: {
    label: 'Ford',
    models: {
      focus: { body: ['hatchback', 'kombi'], newPrice: 105000 },
      fiesta: { body: ['hatchback'], newPrice: 75000 },
      mondeo: { body: ['sedan', 'kombi'], newPrice: 140000 },
      kuga: { body: ['suv'], newPrice: 150000 },
      mustang: { body: ['coupe', 'kabriolet'], newPrice: 260000, premium: true },
    },
  },
  opel: {
    label: 'Opel',
    models: {
      astra: { body: ['hatchback', 'kombi'], newPrice: 100000 },
      corsa: { body: ['hatchback'], newPrice: 75000 },
      insignia: { body: ['sedan', 'kombi'], newPrice: 140000 },
      mokka: { body: ['suv'], newPrice: 110000 },
      zafira: { body: ['minivan'], newPrice: 120000 },
    },
  },
  renault: {
    label: 'Renault',
    models: {
      clio: { body: ['hatchback'], newPrice: 75000 },
      megane: { body: ['hatchback', 'kombi'], newPrice: 100000 },
      captur: { body: ['suv'], newPrice: 100000 },
      scenic: { body: ['minivan'], newPrice: 120000 },
    },
  },
  peugeot: {
    label: 'Peugeot',
    models: {
      '208': { body: ['hatchback'], newPrice: 80000 },
      '308': { body: ['hatchback', 'kombi'], newPrice: 110000 },
      '3008': { body: ['suv'], newPrice: 150000 },
      '5008': { body: ['suv', 'minivan'], newPrice: 165000 },
    },
  },
  kia: {
    label: 'Kia',
    models: {
      ceed: { body: ['hatchback', 'kombi'], newPrice: 100000 },
      sportage: { body: ['suv'], newPrice: 145000 },
      'ev6': { body: ['suv'], newPrice: 230000, electricOnly: true },
      picanto: { body: ['hatchback'], newPrice: 60000 },
    },
  },
  hyundai: {
    label: 'Hyundai',
    models: {
      i20: { body: ['hatchback'], newPrice: 75000 },
      i30: { body: ['hatchback', 'kombi'], newPrice: 100000 },
      tucson: { body: ['suv'], newPrice: 150000 },
      'ioniq 5': { body: ['suv'], newPrice: 220000, electricOnly: true },
    },
  },
  mazda: {
    label: 'Mazda',
    models: {
      '3': { body: ['hatchback', 'sedan'], newPrice: 115000 },
      '6': { body: ['sedan', 'kombi'], newPrice: 150000 },
      'cx-5': { body: ['suv'], newPrice: 160000 },
      'mx-5': { body: ['kabriolet'], newPrice: 140000 },
    },
  },
  volvo: {
    label: 'Volvo',
    models: {
      v60: { body: ['kombi'], newPrice: 210000, premium: true },
      s60: { body: ['sedan'], newPrice: 200000, premium: true },
      xc60: { body: ['suv'], newPrice: 250000, premium: true },
      xc90: { body: ['suv'], newPrice: 360000, premium: true },
    },
  },
  honda: {
    label: 'Honda',
    models: {
      civic: { body: ['hatchback', 'sedan'], newPrice: 125000 },
      jazz: { body: ['hatchback'], newPrice: 90000 },
      'cr-v': { body: ['suv'], newPrice: 175000 },
    },
  },
  dacia: {
    label: 'Dacia',
    models: {
      sandero: { body: ['hatchback'], newPrice: 60000 },
      duster: { body: ['suv'], newPrice: 85000 },
      jogger: { body: ['kombi', 'minivan'], newPrice: 85000 },
    },
  },
  fiat: {
    label: 'Fiat',
    models: {
      '500': { body: ['hatchback', 'kabriolet'], newPrice: 70000 },
      tipo: { body: ['hatchback', 'sedan', 'kombi'], newPrice: 80000 },
      panda: { body: ['hatchback'], newPrice: 60000 },
    },
  },
  tesla: {
    label: 'Tesla',
    models: {
      'model 3': { body: ['sedan'], newPrice: 190000, premium: true, electricOnly: true },
      'model y': { body: ['suv'], newPrice: 210000, premium: true, electricOnly: true },
    },
  },
}

export const BRAND_VALUES: [string, ...string[]] = ['mercedes-benz', 'citroen', 'iveco', 'nissan', 'man', ...Object.keys(CATALOG)]

/** "bmw" → "BMW", "seria 3" → "Seria 3" — для отображения в UI. */
export function displayCarName(brand: string, model: string): string {
  const b = CATALOG[brand]?.label ?? brand
  // коды моделей — заглавными (XC60, CX-5, RAV4, GLC), слова — с заглавной (Seria 3, Klasa C)
  const m = model
    .split(' ')
    .map((w) =>
      /\d|-/.test(w) || w.length <= 3 ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1),
    )
    .join(' ')
  return `${b} ${m}`
}
