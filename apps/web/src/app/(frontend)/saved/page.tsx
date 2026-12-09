'use client'

import { BellRing, Heart, Loader2, Trash2 } from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CarSearchParamsSchema } from '@car/shared'
import { deleteSavedSearch, getFavorites, getSavedSearches } from '@/actions/account'
import { CarCard } from '@/components/chat/car-results'
import { PageShell } from '@/components/page-shell'
import { Card } from '@/components/ui/card'
import { useLanguage } from '@/components/language-provider'
import { filterChips } from '@/lib/car-format'

/** „Moje auta”: ulubione ogłoszenia i obserwowane wyszukiwania (alerty z crona). */
export default function SavedPage() {
  const { t, locale } = useLanguage()
  const qc = useQueryClient()
  const favorites = useQuery({ queryKey: ['favorites'], queryFn: getFavorites })
  const searches = useQuery({ queryKey: ['saved-searches'], queryFn: getSavedSearches })
  const remove = useMutation({
    mutationFn: deleteSavedSearch,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['saved-searches'] }),
  })

  return (
    <PageShell backLabel={t('backToChat')}>
      <h1 className="mb-6 text-2xl font-bold tracking-tight">{t('myCars')}</h1>

      <section className="mb-10">
        <h2 className="mb-3 flex items-center gap-2 font-semibold">
          <BellRing className="text-brand size-4" /> {t('savedSearches')}
        </h2>
        {searches.isLoading && <Loader2 className="text-muted-foreground size-4 animate-spin" />}
        {searches.data?.length === 0 && <p className="text-muted-foreground text-sm">{t('emptySearches')}</p>}
        <div className="grid gap-3 md:grid-cols-2">
          {searches.data?.map((s) => {
            const parsed = CarSearchParamsSchema.safeParse(s.params)
            const chips = parsed.success ? filterChips(parsed.data, locale) : []
            return (
              <Card key={s.id} className="gap-2 p-4">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-medium">{s.title}</p>
                  <button
                    className="text-muted-foreground shrink-0 hover:text-rose-400"
                    aria-label={t('deleteSearch')}
                    title={t('deleteSearch')}
                    onClick={() => remove.mutate(s.id)}
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
                <div className="flex flex-wrap gap-1 text-xs">
                  {chips.map((c) => (
                    <span key={c} className="filter-chip">
                      {c}
                    </span>
                  ))}
                </div>
                <p className="text-muted-foreground text-xs">
                  {t('matchesNow', { count: s.matches.toLocaleString(locale) })} ·{' '}
                  <span className={s.new_matches ? 'text-brand' : undefined}>
                    {t('newSinceSaved', { count: s.new_matches })}
                  </span>
                </p>
              </Card>
            )
          })}
        </div>
      </section>

      <section>
        <h2 className="mb-3 flex items-center gap-2 font-semibold">
          <Heart className="size-4 fill-rose-500 text-rose-500" /> {t('favorites')}
        </h2>
        {favorites.isLoading && <Loader2 className="text-muted-foreground size-4 animate-spin" />}
        {favorites.data?.length === 0 && <p className="text-muted-foreground text-sm">{t('emptyFavorites')}</p>}
        <div className="car-grid">
          {favorites.data?.map((car) => (
            <div key={car.carId} className={car.is_active ? undefined : 'opacity-60'}>
              <CarCard car={car} />
            </div>
          ))}
        </div>
      </section>
    </PageShell>
  )
}
