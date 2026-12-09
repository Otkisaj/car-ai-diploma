import { CAR_PHOTOS } from './car-images.data'
import { CATALOG } from './catalog'
import { VARIANTS } from './variants'

/**
 * Zdjęcia ogłoszeń.
 *
 * 1. Zdjęcie konkretnego modelu i generacji (`/car-models/<marka>/<wariant>/<kolor>.jpg`) —
 *    dobierane po marce, modelu i generacji (albo po roczniku, gdy generacji brak — np. dostawcze).
 *    Kolor ogłoszenia jest wtedy ustawiany na kolor ze zdjęcia, żeby opis zgadzał się z obrazem.
 * 2. Gdy zdjęcia modelu brak — neutralna ilustracja nadwozia w kolorze ogłoszenia
 *    (`/car-cards-dark/<nadwozie>/<kolor>.png`).
 */

/** kolor na zdjęciu → wartość koloru w bazie (polska) */
export const PHOTO_COLOR_PL: Record<string, string> = {
  white: 'biały',
  blue: 'niebieski',
  silver: 'srebrny',
  red: 'czerwony',
  green: 'zielony',
  gray: 'szary',
  black: 'czarny',
  bronze: 'brązowy',
}

/** model w bazie → slug(i) w nazwach folderów ze zdjęciami */
const MODEL_ALIASES: Record<string, string[]> = {
  'seria 1': ['1-series'],
  'seria 3': ['3-series'],
  'seria 4': ['4-series'],
  'seria 5': ['5-series'],
  'klasa a': ['a-class'],
  'klasa b': ['b-class'],
  'klasa c': ['c-class'],
  'klasa e': ['e-class'],
  'klasa v': ['v-class'],
  ceed: ['ceed', 'cee-d'],
  'vivaro-b': ['vivaro-b'],
  'combo van': ['combo'],
}

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/ł/g, 'l')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

// słowa opisujące nadwozie — gdy wariant zaczyna się od nich, zdjęcie nie jest przypisane do generacji
const BODY_WORDS = new Set(
  'hatchback suv wagon sedan crossover mpv coupe van passenger short long compact panel cargo double sportwagon sportback avant touring tourer grandtour sw combi variant liftback fastback convertible three five electric stepway first european pre hybrid four'.split(
    ' ',
  ),
)
// drugi człon innego modelu: „transit-connect” to nie „transit”, „corolla-verso” to nie „corolla”
const OTHER_MODEL_SUFFIX = new Set(
  'connect custom courier verso cross cactus plus sportsvan picasso aircross s-cross city'.split(' '),
)

/**
 * Generacje ze zdjęć, których nazwa różni się od katalogu (rav4 „xa40” = IV), oraz dostawcze
 * (w bazie bez generacji) → lata produkcji; zdjęcie dobierane wtedy po roczniku.
 */
const GEN_YEARS: Record<string, [number, number]> = {
  'mercedes-benz/sprinter/w903': [1995, 2006],
  'mercedes-benz/sprinter/w906': [2006, 2018],
  'mercedes-benz/sprinter/w907': [2018, 2100],
  'mercedes-benz/vito/w447': [2014, 2100],
  'mercedes-benz/citan/w415': [2012, 2021],
  'ford/transit/mk7': [2006, 2013],
  'ford/transit/mk8': [2014, 2100],
  'ford/transit-custom/i': [2012, 2100],
  'ford/transit-connect/ii': [2013, 2022],
  'volkswagen/transporter/t5': [2003, 2015],
  'volkswagen/transporter/t6-1': [2015, 2100],
  'volkswagen/crafter/ii': [2017, 2100],
  'volkswagen/caddy/iv': [2015, 2020],
  'fiat/ducato/244': [2002, 2006],
  'fiat/ducato/x290': [2014, 2100],
  'fiat/doblo/ii': [2010, 2022],
  'citroen/jumper/ii': [2006, 2100],
  'citroen/berlingo/ii': [2008, 2018],
  'peugeot/boxer/ii': [2006, 2100],
  'peugeot/partner/iii': [2018, 2100],
  'renault/master/iii': [2010, 2100],
  'renault/trafic/iii': [2014, 2100],
  'renault/kangoo/ii': [2008, 2021],
  'opel/movano/b': [2010, 2021],
  'opel/vivaro/b': [2014, 2019],
  'iveco/daily/vi': [2014, 2100],
  'toyota/proace/ii': [2016, 2100],
  'nissan/nv200/': [2009, 2100],
  'toyota/rav4/xa40': [2012, 2018],
  'ford/kuga/mk1': [2008, 2012],
  'ford/kuga/mk2': [2012, 2019],
  'volkswagen/polo/v': [2009, 2017],
  'hyundai/i30/i': [2007, 2012],
  'hyundai/i30/ii': [2012, 2017],
  'hyundai/i30/iii': [2017, 2100],
  'mazda/cx-5/ke': [2012, 2017],
}

interface Photo {
  make: string
  variant: string
  color: string
  src: string
  /** slug modelu, do którego pasuje (prefiks wariantu) */
  gen: string | null
}

const PHOTOS: Photo[] = CAR_PHOTOS.map(([make, variant, color]) => ({
  make,
  variant,
  color,
  src: `/car-models/${make}/${variant}/${color}.jpg`,
  gen: null,
}))

export interface CarImageInput {
  carId?: string
  brand: string
  model: string
  generation?: string | null
  year?: number | null
  body_type?: string | null
  color?: string | null
}

const BODY_HINTS: Record<string, string[]> = {
  kombi: ['wagon', 'touring', 'tourer', 'grandtour', 'sportswagon', 'sportwagon', 'combi', 'avant', 'variant', 'sw', 'estate', 'sports'],
  sedan: ['sedan', 'liftback'],
  hatchback: ['hatchback', 'sportback'],
  suv: ['suv', 'crossover'],
  minivan: ['mpv', 'passenger'],
  coupe: ['coupe'],
  kabriolet: ['convertible', 'cabrio'],
}

function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

/** Zdjęcia, których wariant należy do danego modelu, z tokenem generacji. */
function photosOfModel(brand: string, model: string): Photo[] {
  const make = slugify(brand)
  const prefixes = MODEL_ALIASES[model] ?? [slugify(model)]
  const out: Photo[] = []
  for (const p of PHOTOS) {
    if (p.make !== make) continue
    for (const prefix of prefixes) {
      if (p.variant !== prefix && !p.variant.startsWith(prefix + '-')) continue
      const rest = p.variant.slice(prefix.length + 1)
      const [first = '', second = ''] = rest.split('-')
      if (OTHER_MODEL_SUFFIX.has(first) || OTHER_MODEL_SUFFIX.has(`${first}-${second}`)) continue
      // „t6-1”, „x290”, „w907-l2h2” → token generacji; „hatchback”, „suv” → zdjęcie bez generacji
      const gen = !first || BODY_WORDS.has(first) ? null : first === 't6' && second === '1' ? 't6-1' : first
      out.push({ ...p, gen })
      break
    }
  }
  return out
}

/** Lata produkcji generacji ze zdjęcia: z tabeli dostawczych albo z katalogu wersji. */
function genYears(brand: string, model: string, gen: string | null, prefix: string): [number, number] | null {
  const key = `${slugify(brand)}/${prefix}/${gen ?? ''}`
  if (GEN_YEARS[key]) return GEN_YEARS[key]
  const g = VARIANTS[`${brand}/${model}`]?.gens.find(([name]) => name.toLowerCase() === gen)
  return g ? [g[1], g[2] ?? 2100] : null
}

function genMatches(photoGen: string, generation: string) {
  const g = generation.toLowerCase().replace(/\s+/g, '-')
  // „E21” ↔ „e210”, „Mk4” ↔ „mk4”, „VII” ↔ „vii” (rzymskie — tylko dokładnie)
  return photoGen === g || (g.length >= 3 && photoGen.startsWith(g) && /\d/.test(g))
}

/** nadwozie widoczne na zdjęciu (z nazwy wariantu) albo null, gdy nazwa go nie mówi */
function photoBody(variant: string): string | null {
  const words = variant.split('-')
  for (const [body, hints] of Object.entries(BODY_HINTS)) if (hints.some((h) => words.includes(h))) return body
  if (words.includes('van') || words.includes('pickup')) return 'dostawczy'
  return null
}

/**
 * Najlepsze zdjęcie modelu dla ogłoszenia albo null.
 * Kolejność: ta sama generacja → generacja z pasującym rocznikiem → zdjęcie modelu bez generacji.
 */
export function findModelPhoto(
  car: CarImageInput,
): { src: string; color: string; body: string | null } | null {
  const all = photosOfModel(car.brand, car.model)
  if (!all.length) return null
  const prefix = (MODEL_ALIASES[car.model] ?? [slugify(car.model)])[0]

  let pool: Photo[] = []
  if (car.generation) pool = all.filter((p) => p.gen && genMatches(p.gen, car.generation!))
  if (!pool.length && car.year) {
    pool = all.filter((p) => {
      if (!p.gen) return false
      const years = genYears(car.brand, car.model, p.gen, prefix)
      return years ? car.year! >= years[0] && car.year! <= years[1] : false
    })
  }
  if (!pool.length) pool = all.filter((p) => !p.gen)
  if (!pool.length) return null

  // nadwozie: zdjęcie z tym samym nadwoziem; inne nadwozie tylko, jeśli model je ma w katalogu
  // (Golf kombi może dostać zdjęcie hatchbacka — ogłoszenie zmieni się wtedy na hatchback)
  const allowed = CATALOG[car.brand]?.models[car.model]?.body
  pool = pool.filter((p) => {
    const b = photoBody(p.variant)
    if (!b || b === car.body_type || car.body_type === 'dostawczy') return true
    return allowed ? (allowed as readonly string[]).includes(b) : false
  })
  if (!pool.length) return null
  const sameBody = pool.filter((p) => photoBody(p.variant) === car.body_type)
  const sameColor = (sameBody.length ? sameBody : pool).filter(
    (p) => PHOTO_COLOR_PL[p.color] === car.color,
  )
  const pick = sameColor.length ? sameColor : sameBody.length ? sameBody : pool
  const photo = pick[hash(car.carId ?? `${car.brand}${car.model}${car.year}`) % pick.length]
  const body = car.body_type === 'dostawczy' ? null : photoBody(photo.variant)
  return { src: photo.src, color: PHOTO_COLOR_PL[photo.color] ?? photo.color, body }
}

const PNG_BODY: Record<string, string> = {
  sedan: 'sedan',
  kombi: 'wagon',
  suv: 'suv',
  hatchback: 'hatchback',
  coupe: 'coupe',
  kabriolet: 'coupe',
  minivan: 'minivan',
  pickup: 'pickup',
}
const PNG_COLOR: Record<string, string> = {
  czarny: 'black',
  biały: 'white',
  srebrny: 'silver',
  szary: 'silver',
  czerwony: 'red',
  niebieski: 'blue',
  granatowy: 'blue',
  zielony: 'green',
  bordowy: 'red',
  pomarańczowy: 'red',
  brązowy: 'black',
  beżowy: 'silver',
  żółty: 'white',
}
const LONG_VANS = /\b(master|sprinter|ducato|boxer|jumper|crafter|daily|movano|interstar|nv400|tge|deliver 9|lt 35|35s18|50c)/i

/** Ilustracja nadwozia (PNG z przezroczystym tłem) w kolorze ogłoszenia. */
export function bodyIllustration(car: {
  body_type?: string | null
  color?: string | null
  model?: string | null
  description?: string | null
}): string {
  let body = PNG_BODY[car.body_type ?? ''] ?? 'sedan'
  if (car.body_type === 'dostawczy') {
    if (/Typ: PICK-UP\b/i.test(car.description ?? '') || /ranger|hilux|navara|amarok|l200|d-max/i.test(car.model ?? ''))
      body = 'pickup'
    else body = LONG_VANS.test(car.model ?? '') ? 'van-long' : 'van-short'
  }
  return `/car-cards-dark/${body}/${PNG_COLOR[car.color ?? ''] ?? 'silver'}.png`
}

/** Czy `image` w bazie to nasze lokalne zdjęcie (a nie stary placeholder z internetu). */
export const isLocalCarImage = (image?: string | null) =>
  !!image && (image.startsWith('/car-models/') || image.startsWith('/car-cards-dark/'))

/**
 * Obraz i (ewentualnie poprawiony) kolor dla ogłoszenia. Używane przy generowaniu ogłoszeń,
 * przy uzupełnianiu starych rekordów i w panelu admina.
 */
export function chooseCarImage(car: CarImageInput & { description?: string | null }): {
  image: string
  color: string | null
  body_type: string | null
  photo: boolean
} {
  const photo = findModelPhoto(car)
  if (photo)
    return { image: photo.src, color: photo.color, body_type: photo.body ?? car.body_type ?? null, photo: true }
  return { image: bodyIllustration(car), color: car.color ?? null, body_type: car.body_type ?? null, photo: false }
}
