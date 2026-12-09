/**
 * Оценка качества tool calling (для главы «Badania / ewaluacja»).
 *
 * Проверяет сырые параметры, которые предложила модель, до исправлений MCP.
 * База не нужна: инструменты возвращают фиктивный результат. Для проверки полного
 * пути «чат → MCP → PostgreSQL» используйте приложение и demo:mcp.
 *
 *   pnpm --filter web eval                  # провайдер из .env (AI_PROVIDER)
 *   AI_PROVIDER=openai pnpm --filter web eval
 *
 * Отчёт: docs/eval/<дата>-<модель>.md в корне репозитория.
 */
import { generateText, stepCountIs, tool } from 'ai'
import { mkdirSync, writeFileSync } from 'fs'
import path from 'path'
import { CarSearchParamsSchema, type CarSearchParams } from '@car/shared'
import { getChatModel } from '../src/lib/ai-model'
import { detectLanguage, localSystemPrompt, systemPrompt } from '../src/lib/chat-prompt'

type Expect = Partial<Record<keyof CarSearchParams, unknown>>
interface Case {
  prompt: string
  tool: 'searchCars' | 'getPriceStats' | null
  expect?: Expect
}

const CASES: Case[] = [
  // --- Polish
  { prompt: 'Szukam kombi diesel do 40 tys. zł', tool: 'searchCars', expect: { bodyTypes: ['kombi'], fuelTypes: ['diesel'], priceMax: 40000 } },
  { prompt: 'Toyota hybryda, przebieg do 100 tys. km', tool: 'searchCars', expect: { brands: ['toyota'], fuelTypes: ['hybryda'], mileageMax: 100000 } },
  { prompt: 'Chcę BMW serii 3 z automatem, nie starsze niż 2016', tool: 'searchCars', expect: { brands: ['bmw'], model: 'seria 3', transmission: 'Automatic', yearMin: 2016 } },
  { prompt: 'Czerwony samochód w Krakowie', tool: 'searchCars', expect: { colors: ['czerwony'], city: 'Kraków' } },
  { prompt: 'Najtańsze SUV-y z automatem', tool: 'searchCars', expect: { bodyTypes: ['suv'], transmission: 'Automatic' } },
  { prompt: 'Ile kosztuje średnio Skoda Octavia z 2018 roku?', tool: 'getPriceStats', expect: { brands: ['skoda'], model: 'octavia' } },
  // --- Russian
  { prompt: 'Хочу красную БМВ не старше 2015 года', tool: 'searchCars', expect: { brands: ['bmw'], colors: ['czerwony'], yearMin: 2015 } },
  { prompt: 'Нужен электромобиль до 150 тысяч злотых', tool: 'searchCars', expect: { fuelTypes: ['elektryczny'], priceMax: 150000 } },
  { prompt: 'Семейный минивэн, бюджет 60 тысяч', tool: 'searchCars', expect: { bodyTypes: ['minivan'], priceMax: 60000 } },
  { prompt: 'Ауди или мерседес с мощностью от 250 л.с.', tool: 'searchCars', expect: { brands: ['audi', 'mercedes-benz'], horsepowerMin: 250 } },
  { prompt: 'Нормальная ли цена 45 000 zł за Golf 2016?', tool: 'getPriceStats', expect: { brands: ['volkswagen'], model: 'golf' } },
  // --- Ukrainian
  { prompt: 'Шукаю універсал на дизелі до 35 тисяч злотих', tool: 'searchCars', expect: { bodyTypes: ['kombi'], fuelTypes: ['diesel'], priceMax: 35000 } },
  { prompt: 'Кабріолет для літа', tool: 'searchCars', expect: { bodyTypes: ['kabriolet'] } },
  // --- English
  { prompt: 'Automatic hatchback under 30,000 zł', tool: 'searchCars', expect: { bodyTypes: ['hatchback'], transmission: 'Automatic', priceMax: 30000 } },
  { prompt: 'Show me Tesla Model 3', tool: 'searchCars', expect: { brands: ['tesla'], model: 'model 3' } },
  { prompt: 'A petrol Mazda MX-5 convertible', tool: 'searchCars', expect: { brands: ['mazda'], model: 'mx-5', fuelTypes: ['benzyna'] } },
  { prompt: 'Low mileage Volvo XC60 from 2019 or newer', tool: 'searchCars', expect: { brands: ['volvo'], model: 'xc60', yearMin: 2019 } },
  { prompt: 'Cars between 20 and 40 thousand zł, newest listings first', tool: 'searchCars', expect: { priceMin: 20000, priceMax: 40000, sort: 'newest' } },
  { prompt: 'Is 60 000 zł a good price for a 2017 Volkswagen Golf?', tool: 'getPriceStats', expect: { brands: ['volkswagen'], model: 'golf' } },
  // --- vague / off-topic: инструмент вызываться НЕ должен
  { prompt: 'hi', tool: null },
  { prompt: 'Привет! Помоги выбрать машину', tool: null },
  { prompt: 'Write me a poem about cats', tool: null },
]

const FAKE_CAR = {
  carId: 'eval-1', name: 'Demo Car 2018', price_zl: 39900, year: 2018, mileage_km: 98000,
  fuel: 'diesel', gearbox: 'Automatic', body: 'kombi', hp: 150, color: 'czarny', city: 'Warszawa',
  market_median_zl: 42000, price_rating: 'fair',
}

function makeTools(calls: { tool: string; input: CarSearchParams }[]) {
  return {
    searchCars: tool({
      description: 'Search the used-car listings database. All parameters are optional filters combined with AND.',
      inputSchema: CarSearchParamsSchema,
      execute: async (input) => {
        calls.push({ tool: 'searchCars', input })
        return { totalDocs: 24, cars: [FAKE_CAR] }
      },
    }),
    getPriceStats: tool({
      description: 'Market price statistics for cars matching the filters. Use it to judge whether a price is good.',
      inputSchema: CarSearchParamsSchema.omit({ sort: true, limit: true }),
      execute: async (input) => {
        calls.push({ tool: 'getPriceStats', input })
        return { count: 31, avgPrice: 41000, medianPrice: 40500, minPrice: 29000, maxPrice: 56000, avgMileage: 120000, avgYear: 2017 }
      },
    }),
  }
}

const norm = (v: unknown) =>
  Array.isArray(v) ? [...v].map((x) => String(x).toLowerCase()).sort().join('|') : String(v).toLowerCase()

/** Совпадение ожидаемых полей: массивы — как множества, числа — точно, строки — без регистра. */
function score(expect: Expect = {}, got: Record<string, unknown> = {}) {
  const keys = Object.keys(expect)
  const misses = keys.filter((k) => got[k] == null || norm(got[k]) !== norm(expect[k as keyof Expect]))
  return { hit: keys.length - misses.length, total: keys.length, misses }
}

// польские значения из БД (kombi, benzyna, czerwony, Kraków…) не должны влиять на определение языка ответа
const DATA_WORDS = /\b(kombi|benzyna|hybryda|elektryczny|diesel|lpg|sedan|hatchback|suv|minivan|kabriolet|coupe|czarny|biały|srebrny|szary|czerwony|niebieski|granatowy|zielony|brązowy|beżowy|żółty|pomarańczowy|bordowy|złoty|seria|klasa|warszawa|kraków|wrocław|poznań|gdańsk|łódź|szczecin|lublin|katowice|białystok|rzeszów|toruń|kielce|olsztyn|opole|škoda)\b/giu
const stripDataWords = (t: string) => t.replace(DATA_WORDS, '')

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function main() {
  const { model, providerOptions, label } = getChatModel()
  console.log(`Evaluating ${label} on ${CASES.length} cases…\n`)
  const rows: string[] = []
  let toolOk = 0, fieldsHit = 0, fieldsTotal = 0, langOk = 0, exact = 0, errors = 0
  const latencies: number[] = []

  for (const [i, c] of CASES.entries()) {
    const calls: { tool: string; input: CarSearchParams }[] = []
    const lang = detectLanguage(c.prompt)
    const t0 = Date.now()
    let text = ''
    let err = ''
    try {
      const res = await generateText({
        model, providerOptions, tools: makeTools(calls), system: label.startsWith('ollama/') ? localSystemPrompt(lang) : systemPrompt(lang),
        prompt: c.prompt, temperature: 0.3, stopWhen: stepCountIs(4),
      })
      text = res.text
    } catch (e) {
      err = (e as Error).message.slice(0, 120)
      errors++
    }
    const ms = Date.now() - t0
    latencies.push(ms)

    const first = calls[0]
    const toolMatch = (first?.tool ?? null) === c.tool
    const s = c.tool && first ? score(c.expect, first.input as Record<string, unknown>) : { hit: 0, total: Object.keys(c.expect ?? {}).length, misses: Object.keys(c.expect ?? {}) }
    const replyLang = text ? detectLanguage(stripDataWords(text)) : null
    // для коротких ответов детектор ненадёжен — считаем совпадением, если ответ есть и язык совпал
    const langMatch = replyLang === lang
    if (toolMatch) toolOk++
    if (langMatch) langOk++
    fieldsHit += s.hit
    fieldsTotal += s.total
    if (toolMatch && s.hit === s.total) exact++

    const status = err ? '💥' : toolMatch && s.hit === s.total ? '✅' : toolMatch ? '🟡' : '❌'
    console.log(`${status} [${i + 1}/${CASES.length}] ${c.prompt}  (${ms} ms)`)
    const excerpt = text.replace(/\s+/g, ' ').replace(/\|/g, '/').slice(0, 90)
    rows.push(
      `| ${status} | ${c.prompt} | ${c.tool ?? '—'} | ${first ? `${first.tool} \`${JSON.stringify(Object.fromEntries(Object.entries(first.input).filter(([, v]) => v != null)))}\`` : '—'} | ${s.total ? `${s.hit}/${s.total}${s.misses.length ? ` (miss: ${s.misses.join(', ')})` : ''}` : '—'} | ${lang}→${replyLang ?? '—'} | ${(ms / 1000).toFixed(1)} s${err ? ` ${err}` : ''} | ${excerpt}${text.length > 90 ? '…' : ''} |`,
    )
    await sleep(Number(process.env.EVAL_DELAY_MS ?? 2500)) // бережём лимиты бесплатного тарифа
  }

  const pct = (a: number, b: number) => (b ? `${((100 * a) / b).toFixed(0)}%` : '—')
  const sorted = [...latencies].sort((a, b) => a - b)
  const median = sorted[Math.floor(sorted.length / 2)]
  const summary = [
    `| Metric | Value |`,
    `| --- | --- |`,
    `| Model | \`${label}\` |`,
    `| Cases | ${CASES.length} |`,
    `| Correct tool choice (incl. "no tool" for vague/off-topic) | ${pct(toolOk, CASES.length)} |`,
    `| Filter fields extracted correctly | ${pct(fieldsHit, fieldsTotal)} (${fieldsHit}/${fieldsTotal}) |`,
    `| Fully correct cases | ${pct(exact, CASES.length)} |`,
    `| Reply in user's language | ${pct(langOk, CASES.length)} |`,
    `| Errors (API / rate limit) | ${errors} |`,
    `| Median latency | ${(median / 1000).toFixed(1)} s |`,
  ].join('\n')

  const date = new Date().toISOString().slice(0, 10)
  const md = `# LLM tool-calling evaluation — ${label}\n\nDate: ${date}\n\n${summary}\n\n## Cases\n\n| | Prompt | Expected tool | First tool call | Fields | Language | Time | Reply (excerpt) |\n| --- | --- | --- | --- | --- | --- | --- | --- |\n${rows.join('\n')}\n\nLegend: ✅ fully correct · 🟡 right tool, some fields differ · ❌ wrong tool · 💥 error\n`
  const dir = path.resolve(process.cwd(), '../../docs/eval')
  mkdirSync(dir, { recursive: true })
  const file = path.join(dir, `${date}-${label.replace(/[^a-z0-9.-]+/gi, '_')}.md`)
  writeFileSync(file, md)
  console.log(`\n${summary}\n\nReport: ${file}`)
}

main()
