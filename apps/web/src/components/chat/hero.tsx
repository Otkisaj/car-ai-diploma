'use client'

import { Car as CarIcon } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { getCarsMeta } from '@/actions/cars'
import { Logo } from '@/components/logo'
import { useLanguage } from '@/components/language-provider'

// примеры запросов на пустом экране — клик подставляет текст в поле ввода
export function Hero({ onSuggestion }: { onSuggestion: (text: string) => void }) {
  const { locale, t, suggestions } = useLanguage()
  // живая статистика базы: видно, что cron-импорт работает (обновление раз в минуту)
  const { data: meta } = useQuery({
    queryKey: ['carsMeta'],
    queryFn: getCarsMeta,
    refetchInterval: 60_000,
  })

  return (
    <div className="brand-glow flex flex-1 flex-col items-center justify-center gap-6 overflow-auto px-8 py-4 text-center">
      <Logo size="lg" />
      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight">{t('heroTitle')}</h1>
        <p className="text-muted-foreground">
          {t('heroDescription')}
        </p>
      </div>
      {meta && (
        <div className="flex flex-wrap justify-center gap-3 text-xs">
          <Stat value={meta.active.toLocaleString(locale)} label={t('activeListings')} />
          <Stat value={`+${meta.addedLast24h}`} label={t('newIn24h')} />
          <Stat value={String(meta.brands)} label={t('brands')} />
        </div>
      )}
      <div className="flex max-w-xl flex-wrap justify-center gap-2">
        {suggestions.map((s) => (
          <button key={s} className="suggestion-chip" onClick={() => onSuggestion(s)}>
            <CarIcon className="size-3.5" />
            {s}
          </button>
        ))}
      </div>
    </div>
  )
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="stat-tile">
      <span className="text-brand text-base font-semibold">{value}</span>
      <span className="text-muted-foreground">{label}</span>
    </div>
  )
}
