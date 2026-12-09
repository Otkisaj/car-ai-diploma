// Отправка трассы ответа ассистента в API (таблица ai_requests).
// Вызывается из onFinish стрима — уже после ответа пользователю, поэтому токен передаём
// явно (контекст запроса с cookies к этому моменту может быть недоступен). Ошибки глотаем:
// логирование не должно ломать чат.

const BASE = process.env.API_URL ?? 'http://localhost:3001'

export interface ToolTrace {
  tool: string
  input: Record<string, unknown> | null
  totalDocs: number | null
  ms: number
  error?: string | null
}

export interface AiRequestLog {
  model: string
  language: string
  userMessage: string
  tools: ToolTrace[]
  steps: number
  totalMs: number
  inputTokens: number | null
  outputTokens: number | null
  error: string | null
}

export async function logAiRequest(token: string | undefined, log: AiRequestLog): Promise<void> {
  if (!token || process.env.AI_LOG_ENABLED === 'false') return
  try {
    await fetch(`${BASE}/analytics/requests`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ ...log, userMessage: log.userMessage.slice(0, 2000) }),
      cache: 'no-store',
    })
  } catch (e) {
    console.warn('[ai-log] failed:', (e as Error).message)
  }
}
