import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { Logo } from '@/components/logo'
import { LanguageSwitcher } from '@/components/language-switcher'

/** Wspólny układ podstron (ulubione, panel admina): nagłówek z powrotem do czatu. */
export function PageShell({
  children,
  backLabel,
  wide,
}: {
  children: React.ReactNode
  backLabel: string
  wide?: boolean
}) {
  return (
    <main className="brand-glow bg-background min-h-screen">
      <header className="border-border flex h-12 items-center justify-between border-b px-6">
        <Link href="/" className="text-muted-foreground hover:text-foreground flex items-center gap-2 text-sm">
          <ArrowLeft className="size-4" /> {backLabel}
        </Link>
        <div className="flex items-center gap-4">
          <LanguageSwitcher compact />
          <Logo size="sm" />
        </div>
      </header>
      <div className={wide ? 'mx-auto max-w-7xl p-6' : 'mx-auto max-w-6xl p-6'}>{children}</div>
    </main>
  )
}
