import { z } from 'zod'

export const ChatSummarySchema = z.object({
  id: z.number(),
  title: z.string().nullable(),
})

export type ChatSummary = z.infer<typeof ChatSummarySchema>

export const CreateChatSchema = z.object({
  title: z.string().optional(),
})

export const CreateChatResponseSchema = z.object({
  id: z.number(),
})

// parts — непрозрачный payload AI SDK (текст + tool-выводы), хранится и отдаётся как есть
export const MessageSchema = z.object({
  id: z.string(),
  role: z.enum(['user', 'assistant']),
  parts: z.array(z.any()),
})

export type Message = z.infer<typeof MessageSchema>

export const SaveMessagesSchema = z.object({
  messages: z.array(MessageSchema),
})

export type CreateChatInput = z.infer<typeof CreateChatSchema>
export type SaveMessagesInput = z.infer<typeof SaveMessagesSchema>
