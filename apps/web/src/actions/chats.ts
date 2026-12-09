'use server'

import { z } from 'zod'
import {
  ChatSummarySchema,
  CreateChatResponseSchema,
  MessageSchema,
  OkSchema,
} from '@car/shared'
import type { ChatMessage } from '@/lib/chat'
import { apiFetch } from '@/lib/api'

export async function getChats(): Promise<Array<{ id: number; title: string | null }>> {
  return apiFetch('/chats', z.array(ChatSummarySchema))
}

export async function getChatMessages(chatId: number): Promise<ChatMessage[]> {
  const messages = await apiFetch(`/chats/${chatId}/messages`, z.array(MessageSchema))
  // parts восстанавливаются как есть → AI SDK UIMessage (tool-парты/карточки машин на месте)
  return messages as unknown as ChatMessage[]
}

export async function createChat(title?: string): Promise<{ id: number }> {
  return apiFetch('/chats', CreateChatResponseSchema, {
    method: 'POST',
    body: JSON.stringify({ title }),
  })
}

export async function saveMessages(chatId: number, messages: ChatMessage[]): Promise<void> {
  const payload = messages.map((m) => ({
    id: m.id,
    role: m.role === 'assistant' ? 'assistant' : 'user',
    parts: m.parts,
  }))
  await apiFetch(`/chats/${chatId}/messages`, OkSchema, {
    method: 'PUT',
    body: JSON.stringify({ messages: payload }),
  })
}

export async function deleteChat(chatId: number): Promise<void> {
  await apiFetch(`/chats/${chatId}`, OkSchema, { method: 'DELETE' })
}
