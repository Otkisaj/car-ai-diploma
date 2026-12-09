'use client'

import { Logo } from '@/components/logo'
import { useLanguage } from '@/components/language-provider'

export function ChatHeader({ title }: { title?: string | null }) {
  const { t } = useLanguage()
  return (
    <header className="border-border flex h-12 shrink-0 items-center justify-between border-b px-6">
      <span className="truncate text-sm font-medium">{title || t('newConversation')}</span>
      <Logo size="sm" withWordmark={false} />
    </header>
  )
}
