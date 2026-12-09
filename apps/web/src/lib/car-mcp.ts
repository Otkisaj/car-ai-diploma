import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { CarSearchParamsSchema, PaginatedCarsSchema, PriceStatsSchema, type CarSearchParams } from '@car/shared'

// One short-lived connection per tool call. The API keeps the SQL and filter rules.
async function callCarTool(name: 'searchCars' | 'getPriceStats', params: Record<string, unknown>) {
  const url = process.env.MCP_URL ?? `${process.env.API_URL ?? 'http://localhost:3001'}/mcp`
  const client = new Client({ name: 'car-web', version: '1.0.0' })
  const transport = new StreamableHTTPClientTransport(new URL(url))
  await client.connect(transport)
  try {
    const reply = await client.callTool({ name, arguments: params })
    if (reply.isError) throw new Error(`MCP ${name} failed: ${JSON.stringify(reply.content)}`)
    return reply.structuredContent as { result?: unknown; appliedParams?: unknown } | undefined
  } finally {
    await client.close()
  }
}

export async function searchCarsViaMcp(params: CarSearchParams, userText: string, firstTurn: boolean) {
  const reply = await callCarTool('searchCars', { ...params, userText, firstTurn })
  return {
    ...PaginatedCarsSchema.parse(reply?.result),
    appliedParams: CarSearchParamsSchema.parse(reply?.appliedParams),
  }
}

export async function priceStatsViaMcp(params: Omit<CarSearchParams, 'sort' | 'limit'>) {
  return PriceStatsSchema.parse((await callCarTool('getPriceStats', params))?.result)
}
