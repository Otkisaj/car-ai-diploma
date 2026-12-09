import { NextResponse, type NextRequest } from 'next/server'
import { AuthResponseSchema } from '@car/shared'
import { AUTH_COOKIE, AUTH_COOKIE_OPTIONS } from '@/lib/api'

const BASE = process.env.API_URL ?? 'http://localhost:3001'

// Вход без регистрации (по ТЗ аккаунты не обязательны): создаём гостевую сессию и
// возвращаем пользователя туда, куда он шёл. Регистрация остаётся опциональной.
export async function GET(req: NextRequest) {
  const next = req.nextUrl.searchParams.get('next')
  const origin = new URL(req.url)
  origin.host = req.headers.get('host') ?? origin.host
  const target = new URL(next && next.startsWith('/') && !next.startsWith('//') ? next : '/', origin)
  try {
    const res = await fetch(`${BASE}/auth/guest`, { method: 'POST', cache: 'no-store' })
    if (!res.ok) throw new Error(`guest ${res.status}`)
    const { token } = AuthResponseSchema.parse(await res.json())
    const response = NextResponse.redirect(target)
    response.cookies.set(AUTH_COOKIE, token, AUTH_COOKIE_OPTIONS)
    return response
  } catch (e) {
    console.error('[start] guest session failed:', e)
    return NextResponse.redirect(new URL('/login?error=guest', origin))
  }
}
