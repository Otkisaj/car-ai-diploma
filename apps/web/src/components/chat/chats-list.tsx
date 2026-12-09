'use client'

import { BarChart3, Heart, LogIn, LogOut, MessageSquare, Plus, Shield, Trash2, UserRound } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Logo } from '@/components/logo'
import { cn } from '@/lib/utils'
import { logout } from '@/actions/auth'
import { useLanguage } from '@/components/language-provider'
import { LanguageSwitcher } from '@/components/language-switcher'
import { NotificationsBell } from '@/components/notifications-bell'

type Chat = { id: number; title: string | null }

export function ChatsList({
  chats,
  currentChatId,
  userEmail,
  isGuest,
  isAdmin,
  onSelect,
  onDelete,
}: {
  chats: Chat[]
  currentChatId: number | null
  userEmail: string | null
  isGuest?: boolean
  isAdmin?: boolean
  onSelect: (id: number | null) => void
  onDelete: (id: number) => void
}) {
  const router = useRouter()
  const { t } = useLanguage()

  const handleLogout = async () => {
    await logout()
    router.push('/login')
    router.refresh()
  }

  return (
    <aside className="bg-sidebar text-sidebar-foreground border-border flex w-64 shrink-0 flex-col border-r">
      <div className="border-border flex h-12 items-center border-b px-3">
        <Logo size="sm" />
        <div className="ml-auto"><LanguageSwitcher compact /></div>
      </div>

      <div className="p-3">
        <Button size="lg" className="w-full" onClick={() => onSelect(null)}>
          <Plus />
          {t('newChat')}
        </Button>
      </div>

      <ul className="subtle-scrollbar flex-1 space-y-1 overflow-y-auto px-2">
        {chats.length === 0 && (
          <li className="text-muted-foreground flex flex-col items-center gap-2 px-4 py-8 text-center text-xs">
            <MessageSquare className="size-5 opacity-50" />
            {t('emptyChats')}
          </li>
        )}
        {chats.map((chat) => (
          <ChatListItem
            key={chat.id}
            chat={chat}
            active={chat.id === currentChatId}
            onSelect={onSelect}
            onDelete={onDelete}
            newChatLabel={t('newChat')}
            deleteChatLabel={t('deleteChat')}
          />
        ))}
      </ul>

      <div className="border-border space-y-0.5 border-t px-3 py-2">
        <Link href="/saved" className="sidebar-link">
          <Heart className="size-4" /> {t('myCars')}
        </Link>
        <NotificationsBell />
        {isAdmin && (
          <>
            <Link href="/admin" className="sidebar-link">
              <Shield className="size-4" /> {t('adminPanel')}
            </Link>
            <Link href="/insights" className="sidebar-link">
              <BarChart3 className="size-4" /> {t('aiInsights')}
            </Link>
          </>
        )}
      </div>

      {isGuest && (
        <div className="border-border mx-3 mb-3 rounded-md border p-3 text-xs">
          <p className="text-muted-foreground mb-2">
            {t('guestInfo')}
          </p>
          <div className="flex gap-2">
            <Link href="/register" className="text-brand hover:underline">
              {t('saveAccount')}
            </Link>
            <span className="text-muted-foreground">·</span>
            <Link href="/login" className="text-brand hover:underline">
              {t('signIn')}
            </Link>
          </div>
        </div>
      )}

      <div className="border-border flex items-center gap-2 border-t p-3">
        <UserRound className="text-muted-foreground size-4 shrink-0" />
        <span
          className="text-muted-foreground min-w-0 flex-1 truncate text-xs"
          title={userEmail ?? undefined}
        >
          {isGuest ? t('guest') : (userEmail ?? '—')}
        </span>
        <Button
          size="icon-sm"
          variant="ghost"
          onClick={handleLogout}
          aria-label={isGuest ? t('signIn') : t('logout')}
          title={isGuest ? t('signIn') : t('logout')}
          className="hover:text-foreground shrink-0"
        >
          {isGuest ? <LogIn /> : <LogOut />}
        </Button>
      </div>
    </aside>
  )
}

function ChatListItem({
  chat,
  active,
  onSelect,
  onDelete,
  newChatLabel,
  deleteChatLabel,
}: {
  chat: Chat
  active: boolean
  onSelect: (id: number) => void
  onDelete: (id: number) => void
  newChatLabel: string
  deleteChatLabel: string
}) {
  return (
    <li className="group/item relative">
      <button
        onClick={() => onSelect(chat.id)}
        className={cn(
          'w-full truncate rounded-md px-3 py-2 pr-9 text-left text-sm transition-colors',
          active
            ? 'bg-brand/10 text-foreground ring-1 ring-brand/30'
            : 'text-muted-foreground hover:bg-muted hover:text-foreground',
        )}
      >
        {chat.title || newChatLabel}
      </button>
      <Button
        onClick={() => onDelete(chat.id)}
        size="icon-sm"
        variant="ghost"
        aria-label={deleteChatLabel}
        className="absolute top-1/2 right-1 -translate-y-1/2 opacity-0 transition-opacity group-hover/item:opacity-100 hover:text-destructive"
      >
        <Trash2 />
      </Button>
    </li>
  )
}
