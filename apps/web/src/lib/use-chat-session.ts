'use client'

import { useChat } from '@ai-sdk/react'
import { DefaultChatTransport } from 'ai'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import type { ChatMessage } from '@/lib/chat'
import { createChat, deleteChat, getChatMessages, getChats, saveMessages } from '@/actions/chats'
import { getCurrentUser } from '@/actions/auth'

// Контроллер чата: владеет состоянием, синхронизацией с БД и хендлерами.
// Тело Page остаётся тонким — только раскладка из возвращённого API.
export function useChatSession() {
  const {
    messages,
    sendMessage,
    status,
    error,
    regenerate,
    setMessages: setModelMessages,
  } = useChat<ChatMessage>({
    transport: new DefaultChatTransport({
      api: '/api/chat',
    }),
  })

  const chatPromptRef = useRef<HTMLTextAreaElement>(null)

  const router = useRouter()
  const queryClient = useQueryClient()
  const [currentChatId, setCurrentChatId] = useState<number | null>(null)
  const [input, setInput] = useState('')
  const { data: chats = [] } = useQuery({ queryKey: ['chats'], queryFn: getChats })
  const { data: me } = useQuery({ queryKey: ['me'], queryFn: getCurrentUser })

  // какой чат сейчас реально загружен в useChat — отличаем переключение
  // чата от обычного обновления сообщений в текущем чате
  const loadedChatIdRef = useRef<number | null>(null)
  // защита от двойного создания чата, пока async createChat в полёте
  const creatingRef = useRef(false)

  // на throw Unauthorized из любого экшена — отправляем на /login
  const onUnauthorized = useCallback(() => router.push('/login'), [router])

  useEffect(() => {
    // 1) Переключение чата: currentChatId разошёлся с загруженным.
    //    Подменяем сообщения в useChat и выходим — на этом тике не сохраняем,
    //    иначе записали бы сообщения старого чата в новый.
    if (currentChatId !== loadedChatIdRef.current) {
      loadedChatIdRef.current = currentChatId
      if (currentChatId === null) {
        setModelMessages([])
      } else {
        queryClient
          .fetchQuery({
            queryKey: ['chatMessages', currentChatId],
            queryFn: () => getChatMessages(currentChatId),
          })
          .then(setModelMessages)
          .catch(onUnauthorized)
      }
      chatPromptRef.current?.focus()
      return
    }

    // 2) Сохранение: сообщения принадлежат текущему загруженному чату.
    if (status !== 'ready' || messages.length === 0) return

    if (currentChatId === null) {
      // первый ответ в новой сессии — заводим чат под него
      if (creatingRef.current) return
      creatingRef.current = true
      const firstUserText =
        messages
          .find((m) => m.role === 'user')
          ?.parts.map((p) => (p.type === 'text' ? p.text : ''))
          .join('') ?? ''
      void (async () => {
        try {
          const { id } = await createChat(firstUserText.slice(0, 40) || 'New chat')
          await saveMessages(id, messages)
          loadedChatIdRef.current = id
          setCurrentChatId(id)
          queryClient.invalidateQueries({ queryKey: ['chats'] })
        } catch {
          onUnauthorized()
        } finally {
          creatingRef.current = false
        }
      })()
    } else {
      void saveMessages(currentChatId, messages).catch(onUnauthorized)
    }
  }, [currentChatId, messages, status, setModelMessages, queryClient, onUnauthorized])

  const submit = useCallback((text: string) => sendMessage({ text }), [sendMessage])

  const applySuggestion = useCallback((text: string) => {
    setInput(text)
    chatPromptRef.current?.focus()
  }, [])

  const deleteChatById = useCallback(
    async (id: number) => {
      try {
        await deleteChat(id)
      } catch {
        onUnauthorized()
        return
      }
      if (currentChatId === id) setCurrentChatId(null)
      queryClient.invalidateQueries({ queryKey: ['chats'] })
    },
    [currentChatId, queryClient, onUnauthorized],
  )

  const currentChat = chats.find((c) => c.id === currentChatId)

  return {
    messages,
    status,
    error,
    regenerate,
    chats,
    currentChatId,
    currentChat,
    userEmail: me?.email ?? null,
    isGuest: me?.isGuest ?? false,
    isAdmin: me?.role === 'admin',
    // null пока me грузится; false = залогинен, но email не подтверждён (гейт чата)
    emailVerified: me ? me.emailVerified : null,
    input,
    setInput,
    chatPromptRef,
    selectChat: setCurrentChatId,
    deleteChat: deleteChatById,
    applySuggestion,
    submit,
  }
}
