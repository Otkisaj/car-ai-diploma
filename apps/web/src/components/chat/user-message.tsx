'use client'

import type { ChatMessage } from '@/lib/chat'

export function UserMessage({ message }: { message: ChatMessage }) {
  return (
    <div className="user-message">
      {message.parts.map((part, index) =>
        part.type === 'text' ? <span key={index}>{part.text}</span> : null,
      )}
    </div>
  )
}
