import { z } from 'zod'

// Одна «реплика» ассистента: что спросил пользователь, какие инструменты и с какими
// параметрами вызвала модель, сколько это заняло и сколько токенов стоило.
export const AiToolTraceSchema = z.object({
  tool: z.string().max(64),
  input: z.record(z.string(), z.unknown()).nullable(),
  totalDocs: z.number().nullable(),
  ms: z.number(),
  error: z.string().max(500).nullable().optional(),
})

export const AiRequestLogSchema = z.object({
  model: z.string().max(128),
  language: z.string().max(32),
  userMessage: z.string().max(2000),
  tools: z.array(AiToolTraceSchema).max(20),
  steps: z.number().int(),
  totalMs: z.number(),
  inputTokens: z.number().nullable(),
  outputTokens: z.number().nullable(),
  error: z.string().max(500).nullable(),
})

export type AiRequestLog = z.infer<typeof AiRequestLogSchema>
