'use server'

import {
  CarSchema,
  type CarsMeta,
  CarsMetaSchema,
  type CarSearchRequest,
  type CarWhere,
  type PaginatedCars,
  PaginatedCarsSchema,
  type PriceStats,
  PriceStatsSchema,
} from '@car/shared'
import { z } from 'zod'
import { apiFetch } from '@/lib/api'

export async function searchForCars(req: CarSearchRequest): Promise<PaginatedCars> {
  return apiFetch('/cars/search', PaginatedCarsSchema, {
    method: 'POST',
    body: JSON.stringify(req),
  })
}

export async function getCarsMeta(): Promise<CarsMeta | null> {
  try {
    return await apiFetch('/cars/meta', CarsMetaSchema)
  } catch {
    return null
  }
}

export async function getPriceStats(where: CarWhere): Promise<PriceStats> {
  return apiFetch('/cars/stats', PriceStatsSchema, {
    method: 'POST',
    body: JSON.stringify({ where }),
  })
}

const ListingSchema = CarSchema.extend({ is_active: z.boolean() })
export type Listing = z.infer<typeof ListingSchema>

export async function getListing(carId: string): Promise<Listing | null> {
  try {
    return await apiFetch(`/cars/${encodeURIComponent(carId)}`, ListingSchema)
  } catch {
    return null
  }
}
