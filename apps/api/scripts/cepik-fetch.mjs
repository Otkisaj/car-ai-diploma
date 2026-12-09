#!/usr/bin/env node
/**
 * Pobiera próbkę OTWARTYCH danych CEPiK (api.cepik.gov.pl, Ministerstwo Cyfryzacji) i zapisuje
 * zagregowane liczności: marka | model | rok produkcji | paliwo | pojemność silnika.
 *
 * Bierzemy wyłącznie samochody osobowe UŻYWANE z datą OSTATNIEJ rejestracji (typ-daty=2) —
 * to przybliżenie rynku wtórnego (zmiana właściciela / sprowadzenie). Nie pobieramy żadnych
 * ogłoszeń ani danych osobowych — rejestr nie zawiera właścicieli, VIN ani cen.
 *
 * Wynik (apps/api/data/cepik-sample.json) jest wejściem dla `cepik-calibrate.mjs`.
 *
 *   node apps/api/scripts/cepik-fetch.mjs [YYYYMMDD ...]
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'cepik-sample.json')
const API = 'https://api.cepik.gov.pl/pojazdy'
const VOIVODESHIPS = ['02', '04', '06', '08', '10', '12', '14', '16', '18', '20', '22', '24', '26', '28', '30', '32']
// kilka dni roboczych rozłożonych w roku — próbka sezonowo zrównoważona
const DAYS = process.argv.slice(2).length
  ? process.argv.slice(2)
  : ['20250312', '20250611', '20250910', '20251112', '20260211', '20260513']
const CONCURRENCY = 4

async function getJson(url, attempt = 1) {
  try {
    const res = await fetch(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(90_000) })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return await res.json()
  } catch (e) {
    if (attempt >= 4) throw e
    await new Promise((r) => setTimeout(r, 2000 * attempt))
    return getJson(url, attempt + 1)
  }
}

const counts = new Map()
let records = 0
let usedRecords = 0

function add(a) {
  records++
  if (!String(a['pochodzenie-pojazdu'] ?? '').startsWith('UŻYW')) return
  usedRecords++
  const cm3 = a['pojemnosc-skokowa-silnika'] ? Math.round(a['pojemnosc-skokowa-silnika'] / 100) * 100 : 0
  const key = [a.marka, a.model, a['rok-produkcji'], a['rodzaj-paliwa'], cm3].join('|')
  counts.set(key, (counts.get(key) ?? 0) + 1)
}

async function fetchDay(woj, day) {
  for (let page = 1; ; page++) {
    const q = new URLSearchParams({
      wojewodztwo: woj,
      'data-od': day,
      'data-do': day,
      'typ-daty': '2',
      'tylko-zarejestrowane': 'true',
      'pokaz-wszystkie-pola': 'false',
      limit: '500',
      page: String(page),
      'filter[rodzaj-pojazdu]': 'SAMOCHÓD OSOBOWY',
    })
    const json = await getJson(`${API}?${q}`)
    for (const row of json.data ?? []) add(row.attributes)
    if (!json.links?.next || (json.data ?? []).length < 500) return
  }
}

const jobs = DAYS.flatMap((d) => VOIVODESHIPS.map((w) => [w, d]))
let done = 0
async function worker() {
  while (jobs.length) {
    const [w, d] = jobs.shift()
    try {
      await fetchDay(w, d)
    } catch (e) {
      console.warn(`skip woj ${w} ${d}: ${e.message}`)
    }
    done++
    if (done % 8 === 0) console.log(`${done}/${DAYS.length * VOIVODESHIPS.length} … used cars: ${usedRecords}`)
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, worker))

mkdirSync(dirname(OUT), { recursive: true })
writeFileSync(
  OUT,
  JSON.stringify(
    {
      source: 'CEPiK — api.cepik.gov.pl/pojazdy (Ministerstwo Cyfryzacji), dane otwarte',
      query: 'samochody osobowe, typ-daty=2 (data ostatniej rejestracji), pochodzenie UŻYW.*',
      days: DAYS,
      voivodeships: VOIVODESHIPS,
      fetchedAt: new Date().toISOString(),
      records,
      usedRecords,
      // "MARKA|MODEL|ROK|PALIWO|CM3(zaokr. do 100)" → liczba pojazdów
      counts: Object.fromEntries([...counts].sort((a, b) => b[1] - a[1])),
    },
    null,
    0,
  ),
)
console.log(`saved ${OUT}: ${usedRecords} used of ${records} records, ${counts.size} keys`)
