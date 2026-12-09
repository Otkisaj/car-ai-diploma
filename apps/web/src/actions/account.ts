'use server'

import {
  CarSchema,
  NotificationsSchema,
  PriceHistoryPointSchema,
  SavedSearchSchema,
  type Notifications,
  type PriceHistoryPoint,
  type SavedSearch,
  type SavedSearchCreate,
} from '@car/shared'
import { z } from 'zod'
import { apiFetch } from '@/lib/api'

const OkSchema = z.object({ ok: z.literal(true) })
const FavoriteCarSchema = CarSchema.extend({ is_active: z.boolean() })
export type FavoriteCar = z.infer<typeof FavoriteCarSchema>

// ───────────────────────── ulubione

export async function getFavoriteIds(): Promise<string[]> {
  try {
    return await apiFetch('/me/favorites/ids', z.array(z.string()))
  } catch {
    return []
  }
}

export async function getFavorites(): Promise<FavoriteCar[]> {
  return apiFetch('/me/favorites', z.array(FavoriteCarSchema))
}

export async function setFavorite(carId: string, on: boolean): Promise<void> {
  await apiFetch(`/me/favorites/${encodeURIComponent(carId)}`, OkSchema, { method: on ? 'PUT' : 'DELETE' })
}

// ───────────────────────── obserwowane wyszukiwania

export async function getSavedSearches(): Promise<SavedSearch[]> {
  return apiFetch('/me/searches', z.array(SavedSearchSchema))
}

export async function saveSearch(body: SavedSearchCreate): Promise<{ id: number }> {
  return apiFetch('/me/searches', z.object({ id: z.number() }), {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export async function deleteSavedSearch(id: number): Promise<void> {
  await apiFetch(`/me/searches/${id}`, OkSchema, { method: 'DELETE' })
}

// ───────────────────────── powiadomienia

export async function getNotifications(): Promise<Notifications> {
  try {
    return await apiFetch('/me/notifications', NotificationsSchema)
  } catch {
    return { unread: 0, docs: [] }
  }
}

export async function markNotificationsRead(): Promise<void> {
  await apiFetch('/me/notifications/read', OkSchema, { method: 'POST' })
}

// ───────────────────────── historia cen (publiczna)

export async function getPriceHistory(carId: string): Promise<PriceHistoryPoint[]> {
  try {
    return await apiFetch(`/cars/${encodeURIComponent(carId)}/price-history`, z.array(PriceHistoryPointSchema))
  } catch {
    return []
  }
}
