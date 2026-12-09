import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, CalendarDays, Camera, History, Info, MapPin, TrendingDown, TrendingUp } from 'lucide-react'
import { getListing } from '@/actions/cars'
import { getPriceHistory } from '@/actions/account'
import { FavoriteButton } from '@/components/favorite-button'
import { Card } from '@/components/ui/card'
import { Logo } from '@/components/logo'
import { CarIllustration } from '@/components/car-illustration'
import { PriceBadge, PriceDropBadge } from '@/components/chat/car-results'
import { formatKm, formatPrice } from '@/lib/car-format'
import { cookies } from 'next/headers'
import { LOCALE_COOKIE, parseLocale, translate, translateCarTerm, type TranslationKey } from '@/lib/i18n'
import { LanguageSwitcher } from '@/components/language-switcher'

// Страница «оригинального объявления» вымышленного сервиса. Реальные площадки (otomoto и т.п.)
// не используются — все объявления синтетические, поэтому ссылка ведёт сюда.
export default async function ListingPage({ params }: { params: Promise<{ carId: string }> }) {
  const locale = parseLocale((await cookies()).get(LOCALE_COOKIE)?.value)
  const tr = (key: TranslationKey, values?: Record<string, string | number>) => translate(locale, key, values)
  const { carId } = await params
  const car = await getListing(decodeURIComponent(carId))
  if (!car) notFound()
  const history = await getPriceHistory(car.carId)
  const isPhoto = car.image?.startsWith('/car-models/')

  const allRows: [string, string | number | null | undefined][] = [
    [tr('productionYear'), car.year],
    [tr('generation'), car.generation],
    [tr('version'), car.version],
    [tr('trim'), car.trim],
    [tr('mileageLabel'), formatKm(car.mileage_km)],
    [tr('fuel'), translateCarTerm(locale, car.fuel_type)],
    [tr('transmission'), translateCarTerm(locale, car.transmission)],
    [tr('power'), `${car.horsepower} HP`],
    [tr('engineCapacity'), car.engine_volume_cm3 ? `${car.engine_volume_cm3} cm³` : '—'],
    [tr('bodyType'), translateCarTerm(locale, car.body_type)],
    [tr('doors'), car.doors],
    [tr('color'), translateCarTerm(locale, car.color)],
    [tr('location'), car.city],
  ]
  // старые объявления (до появления поколений/версий) — без пустых строк
  const rows = allRows.filter(([, v]) => v != null && v !== '')

  return (
    <main className="brand-glow bg-background min-h-screen">
      <header className="border-border flex h-12 items-center justify-between border-b px-6">
        <Link href="/" className="text-muted-foreground hover:text-foreground flex items-center gap-2 text-sm">
          <ArrowLeft className="size-4" /> {tr('backToChat')}
        </Link>
        <div className="flex items-center gap-4"><LanguageSwitcher compact /><Logo size="sm" /></div>
      </header>

      <div className="mx-auto max-w-5xl p-6">
        <div className="border-brand/30 bg-brand/5 text-muted-foreground mb-6 flex items-center gap-2 rounded-md border px-4 py-2 text-xs">
          <Info className="size-4 shrink-0" />
          {tr('demoListing')}
        </div>

        {!car.is_active && (
          <div className="border-destructive/40 bg-destructive/10 text-destructive mb-6 rounded-md border px-4 py-2 text-sm">
            {tr('listingRemoved')}
          </div>
        )}

        <div className="grid gap-6 md:grid-cols-[3fr_2fr]">
          <div>
            <Card className="relative aspect-[16/9] overflow-hidden p-0">
              <CarIllustration
                image={car.image}
                alt={car.name}
                bodyType={car.body_type}
                color={car.color}
                model={car.model}
                description={car.description}
                priority
              />
            </Card>
            {isPhoto && (
              <p className="text-muted-foreground mt-2 flex items-center gap-1.5 text-xs">
                <Camera className="size-3.5" /> {tr('photoDisclaimer')}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">{car.name}</h1>
              <div className="mt-2 flex items-center gap-3">
                <p className="text-brand text-3xl font-semibold">{formatPrice(car.price_zl)}</p>
                <PriceBadge car={car} />
                <PriceDropBadge car={car} />
              </div>
              {car.previous_price_zl && car.previous_price_zl > car.price_zl && (
                <p className="text-muted-foreground mt-1 text-sm line-through">{formatPrice(car.previous_price_zl)}</p>
              )}
              {car.market_median && (
                <p className="text-muted-foreground mt-1 text-xs">
                  {tr('marketMedian', { price: formatPrice(car.market_median) })}
                </p>
              )}
              <div className="text-muted-foreground mt-2 flex flex-wrap gap-4 text-sm">
                {car.city && (
                  <span className="flex items-center gap-1">
                    <MapPin className="size-4" /> {car.city}
                  </span>
                )}
                {car.published_at && (
                  <span className="flex items-center gap-1">
                    <CalendarDays className="size-4" />
                    {new Date(car.published_at).toLocaleDateString(locale)}
                  </span>
                )}
              </div>
              <FavoriteButton carId={car.carId} variant="inline" className="mt-4" />
            </div>

            <Card className="gap-0 p-0">
              <dl className="divide-border divide-y text-sm">
                {rows.map(([k, v]) => (
                  <div key={k} className="flex justify-between px-4 py-2">
                    <dt className="text-muted-foreground">{k}</dt>
                    <dd className="font-medium">{v ?? '—'}</dd>
                  </div>
                ))}
              </dl>
            </Card>
          </div>
        </div>

        <Card className="mt-6 p-5">
          <h2 className="mb-3 flex items-center gap-2 font-semibold">
            <History className="size-4" /> {tr('priceHistory')}
          </h2>
          {history.length === 0 ? (
            <p className="text-muted-foreground text-sm">{tr('priceHistoryEmpty')}</p>
          ) : (
            <ol className="space-y-2 text-sm">
              {history.map((h, i) => {
                const down = h.new_price < h.old_price
                const pct = Math.round(Math.abs(1 - h.new_price / h.old_price) * 100)
                return (
                  <li key={i} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="text-muted-foreground w-24 tabular-nums">
                      {new Date(h.changed_at).toLocaleDateString(locale)}
                    </span>
                    {down ? (
                      <TrendingDown className="size-4 text-rose-400" />
                    ) : (
                      <TrendingUp className="size-4 text-amber-400" />
                    )}
                    <span className="text-muted-foreground line-through">{formatPrice(h.old_price)}</span>
                    <span className="font-medium">{formatPrice(h.new_price)}</span>
                    <span className={down ? 'text-rose-400' : 'text-amber-400'}>
                      {down ? '−' : '+'}
                      {pct}%
                    </span>
                    <span className="text-muted-foreground text-xs">
                      {tr('priceChangedBy', { source: tr(h.source === 'admin' ? 'sourceAdmin' : 'sourceMarket') })}
                    </span>
                  </li>
                )
              })}
            </ol>
          )}
        </Card>

        {car.description && (
          <Card className="mt-6 p-5">
            <h2 className="mb-2 font-semibold">{tr('description')}</h2>
            <p className="text-muted-foreground leading-7">{car.description}</p>
            <p className="text-muted-foreground mt-4 text-xs">ID: {car.carId}</p>
          </Card>
        )}
      </div>
    </main>
  )
}
