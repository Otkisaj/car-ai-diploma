'use client'

import { ArrowUp, Loader2 } from 'lucide-react'
import { useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { useLanguage } from '@/components/language-provider'
import { VoiceInput } from '@/components/chat/voice-input'

export function PromptField({
  chatPromptRef,
  value,
  onChange,
  sendMessage,
  disabled,
  isStreaming,
}: {
  chatPromptRef: React.RefObject<HTMLTextAreaElement | null>
  value: string
  onChange: (value: string) => void
  sendMessage: (string: string) => void
  disabled?: boolean
  isStreaming?: boolean
}) {
  const { t } = useLanguage()
  // возвращаем фокус, как только текстареа снова активна (после ответа)
  useEffect(() => {
    if (!disabled) chatPromptRef.current?.focus()
  }, [disabled, chatPromptRef])

  const handleSend = () => {
    if (disabled) return // пока идёт ответ — не отправляем
    if (value.trim()) {
      sendMessage(value)
      onChange('')
    }
  }

  return (
    <div>
      <Card className="focus-within:ring-brand/40 rounded-2xl p-2 transition-shadow focus-within:ring-2">
        <form
          className="flex flex-row items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            handleSend()
          }}
        >
          <Textarea
            ref={chatPromptRef}
            className="min-h-16 resize-none border-0 bg-transparent text-base! shadow-none focus-visible:ring-0"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={t('promptPlaceholder')}
            onKeyDown={(k) => {
              if (k.key === 'Enter' && !k.shiftKey) {
                k.preventDefault()
                handleSend()
              }
            }}
          />
          <VoiceInput
            disabled={disabled}
            onText={(text) => onChange(value.trim() ? `${value.trim()} ${text}` : text)}
          />
          <Button
            type="submit"
            size="icon-lg"
            className="size-10 shrink-0 rounded-full"
            disabled={disabled}
            aria-label={t('send')}
          >
            {isStreaming ? <Loader2 className="animate-spin" /> : <ArrowUp />}
          </Button>
        </form>
      </Card>
      <p className="text-muted-foreground mt-1.5 px-2 text-center text-xs">
        {t('promptHelp')}
      </p>
    </div>
  )
}
