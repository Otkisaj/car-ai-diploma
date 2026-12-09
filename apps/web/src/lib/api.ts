import { cookies } from 'next/headers'
import { z } from 'zod'

// Серверный BFF-хелпер: дергает Nest API, прокидывает JWT из httpOnly-куки как Bearer,
// валидирует ответ zod-схемой. Ошибки API приводятся к Error(message) из тела { error }.
const BASE = process.env.API_URL ?? 'http://localhost:3001'
export const AUTH_COOKIE = 'auth-token'
// живёт столько же, сколько JWT (7 дней) — гостевая история не теряется при закрытии браузера
export const AUTH_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production' && process.env.COOKIE_SECURE !== 'false',
  sameSite: 'lax' as const,
  path: '/',
  maxAge: 60 * 60 * 24 * 7,
}

export async function apiFetch<T>(
  path: string,
  schema: z.ZodType<T>,
  init?: RequestInit,
): Promise<T> {
  const token = (await cookies()).get(AUTH_COOKIE)?.value
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
    cache: 'no-store',
  })

  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null
    throw new Error(body?.error ?? `API error ${res.status}`)
  }

  return schema.parse(await res.json())
}
