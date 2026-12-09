import { CATALOG, type Car, type CarSearchParams } from '@car/shared'
import { translateCarTerm, type Locale } from '@/lib/i18n'

export const formatPrice = (zl: number) => `${zl.toLocaleString('pl-PL')} zł`
export const formatKm = (km: number) => `${km.toLocaleString('pl-PL')} km`

export function carSpecs(car: Car, locale: Locale): string[] {
  return [
    String(car.year),
    formatKm(car.mileage_km),
    translateCarTerm(locale, car.fuel_type),
    car.transmission ? translateCarTerm(locale, car.transmission) : null,
  ].filter((x): x is string => Boolean(x))
}

// листинг на нашем «сервисе»: старые записи хранили внешний URL — всегда ведём на свою страницу
export const listingHref = (car: Car) => `/listing/${encodeURIComponent(car.carId)}`

/** Человекочитаемые чипы применённых фильтров ("BMW", "≤ 50 000 zł", "diesel"…). */
export function filterChips(p: CarSearchParams | null | undefined, locale: Locale): string[] {
  if (!p) return []
  const chips: string[] = []
  p.brands?.forEach((b) => chips.push(CATALOG[b]?.label ?? b))
  if (p.model) chips.push(p.model)
  if (p.priceMin != null || p.priceMax != null)
    chips.push(
      p.priceMin != null && p.priceMax != null
        ? `${formatPrice(p.priceMin)} – ${formatPrice(p.priceMax)}`
        : p.priceMax != null
          ? `≤ ${formatPrice(p.priceMax)}`
          : `≥ ${formatPrice(p.priceMin!)}`,
    )
  if (p.yearMin != null || p.yearMax != null)
    chips.push(`${p.yearMin ?? '…'}–${p.yearMax ?? '…'}`)
  if (p.mileageMax != null) chips.push(`≤ ${formatKm(p.mileageMax)}`)
  if (p.horsepowerMin != null) chips.push(`≥ ${p.horsepowerMin} HP`)
  p.fuelTypes?.forEach((f) => chips.push(translateCarTerm(locale, f)))
  p.bodyTypes?.forEach((b) => chips.push(translateCarTerm(locale, b)))
  if (p.transmission) chips.push(translateCarTerm(locale, p.transmission))
  p.colors?.forEach((c) => chips.push(translateCarTerm(locale, c)))
  if (p.city) chips.push(p.city)
  return chips
}
