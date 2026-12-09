import { z } from 'zod'
import { CarSearchParamsSchema } from './search'

// ───────────────────────── Obserwowane wyszukiwania (alerty)

export const SavedSearchCreateSchema = z.object({
  title: z.string().trim().min(1).max(120),
  params: CarSearchParamsSchema.omit({ sort: true, limit: true }),
})
export type SavedSearchCreate = z.infer<typeof SavedSearchCreateSchema>

export const SavedSearchSchema = z.object({
  id: z.number(),
  title: z.string(),
  params: z.record(z.string(), z.unknown()),
  created_at: z.coerce.string(),
  matches: z.number(),
  new_matches: z.number(),
})
export type SavedSearch = z.infer<typeof SavedSearchSchema>

// ───────────────────────── Powiadomienia (z crona)

export const NotificationSchema = z.object({
  id: z.number(),
  kind: z.enum(['new_match', 'price_drop']),
  message: z.string(),
  car_id: z.string().nullable(),
  car_name: z.string().nullable(),
  car_image: z.string().nullable(),
  price_zl: z.number().nullable(),
  saved_search_id: z.number().nullable(),
  read_at: z.coerce.string().nullable(),
  created_at: z.coerce.string(),
})
export type Notification = z.infer<typeof NotificationSchema>

export const NotificationsSchema = z.object({
  unread: z.number(),
  docs: z.array(NotificationSchema),
})
export type Notifications = z.infer<typeof NotificationsSchema>
