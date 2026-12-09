import { json, type Request, type Response } from 'express'
import { z } from 'zod'
import type { INestApplication } from '@nestjs/common'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import { CarSearchParamsSchema, clampLimit, toCarWhere, toSort, type CarSearchParams } from '@car/shared'
import { CarsService } from './cars/cars.service'

function checkedParams(raw: unknown) {
  const p = CarSearchParamsSchema.parse(raw)
  for (const value of [p.priceMin, p.priceMax, p.mileageMax, p.horsepowerMin, p.horsepowerMax]) {
    if (value != null && (value < 0 || !Number.isFinite(value))) throw new Error('Invalid numeric filter')
  }
  if (p.yearMin != null && p.yearMax != null && p.yearMin > p.yearMax) {
    throw new Error('yearMin cannot exceed yearMax')
  }
  if (p.priceMin != null && p.priceMax != null && p.priceMin > p.priceMax) {
    throw new Error('priceMin cannot exceed priceMax')
  }
  return p
}

const SearchInput = CarSearchParamsSchema.extend({
  userText: z.string().max(1000).optional(),
  firstTurn: z.boolean().optional(),
})

// Small local models sometimes add filters the user never asked for. Keep explicit requests exact.
function respectUserText(p: CarSearchParams, text: string, firstTurn: boolean): CarSearchParams {
  const plain = (value: string) => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l')
  const colors = [
    { name: 'czerwony', words: /czerw|красн|\bred\b/i },
    { name: 'czarny', words: /czarn|ч[её]рн|\bblack\b/i },
    { name: 'biały', words: /bia[łl]|бел|\bwhite\b/i },
  ].filter((color) => color.words.test(text)).map((color) => color.name)
  if (colors.length) p.colors = colors as CarSearchParams['colors']
  else if (firstTurn) p.colors = null

  // A seven-person family needs space; a convertible is an invalid model guess.
  // Seat count is not stored, so this narrows candidates without claiming 7 seats.
  if (/(?:7\s*(?:мест|человек|os[oó]b|miejsc|seats|people)|семь\s*(?:мест|человек)|siedem\s*(?:os[oó]b|miejsc)|seven\s*(?:seats|people)|минив[эе]н|minivan)/i.test(text)) {
    p.bodyTypes = ['minivan']
  }

  const budget = text.match(/(?:\bdo\b|до|under|up to|poniżej|budżet|бюджет|budget)\s*(\d{1,3}(?:[ ,.]\d{3})+|\d+(?:[,.]\d+)?)\s*(tys\w*|тыс\w*|k\b)?/i)
  if (budget) {
    const thousands = /^\d{1,3}(?:[ ,.]\d{3})+$/.test(budget[1])
    const amount = Number(thousands ? budget[1].replace(/[ ,.]/g, '') : budget[1].replace(',', '.'))
    p.priceMax = amount * (budget[2] ? 1000 : 1)
  }
  if (firstTurn && p.city && !plain(text).includes(plain(p.city).slice(0, 4))) p.city = null
  if (firstTurn && !/najnowsz|новейш|newest|ostatni|последн/i.test(text)) p.sort = null
  return p
}

/** Two read-only tools. The model supplies filters; only our code builds the database query. */
export function mountMcp(app: INestApplication) {
  const cars = app.get(CarsService)
  const http = app.getHttpAdapter().getInstance()
  // Nest detects an existing JSON parser and skips its own. Register ours globally
  // so ordinary API routes (login, search, etc.) receive their request bodies too.
  http.use(json({ limit: '1mb' }))

  http.post('/mcp', async (req: Request, res: Response) => {
    // A fresh server and transport per request keep this endpoint stateless.
    const server = new McpServer({ name: 'car-search', version: '1.0.0' })

    server.registerTool('searchCars', {
      description: 'Search car listings using validated filters. Maximum 6 cars returned.',
      inputSchema: SearchInput,
      annotations: { readOnlyHint: true },
    }, async (raw) => {
      const start = Date.now()
      const p = respectUserText(checkedParams(raw), raw.userText ?? '', raw.firstTurn ?? false)
      const result = await cars.search({ where: toCarWhere(p), sort: toSort(p), limit: clampLimit(p.limit) })
      console.log(`[mcp] searchCars ${JSON.stringify(p)} -> ${result.totalDocs} matches (${Date.now() - start} ms)`)
      return { content: [{ type: 'text', text: `${result.totalDocs} cars found` }], structuredContent: { result, appliedParams: p } }
    })

    server.registerTool('getPriceStats', {
      description: 'Price statistics for cars matching validated filters.',
      inputSchema: CarSearchParamsSchema.omit({ sort: true, limit: true }),
      annotations: { readOnlyHint: true },
    }, async (raw) => {
      const start = Date.now()
      const p = checkedParams(raw)
      const result = await cars.stats({ where: toCarWhere(p) })
      console.log(`[mcp] getPriceStats ${JSON.stringify(p)} -> ${result.count} cars (${Date.now() - start} ms)`)
      return { content: [{ type: 'text', text: `${result.count} cars in statistics` }], structuredContent: { result } }
    })

    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true })
    res.on('close', () => { void server.close() })
    try {
      await server.connect(transport)
      await transport.handleRequest(req, res, req.body)
    } catch (error) {
      console.error('[mcp] request failed', error)
      if (!res.headersSent) res.status(500).json({ error: 'MCP request failed' })
    }
  })
}
