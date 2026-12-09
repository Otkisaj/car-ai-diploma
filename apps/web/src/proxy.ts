import { NextResponse, type NextRequest } from 'next/server'

// Лёгкая проверка наличия auth-куки. Реальная валидация — в API (Bearer); proxy на edge
// только быстро редиректит очевидно неавторизованного юзера на /login.
export function proxy(req: NextRequest) {
  const hasToken = req.cookies.has('auth-token')
  if (!hasToken) {
    const url = req.nextUrl.clone()
    // без куки — сразу заводим гостевую сессию (регистрация не обязательна)
    url.pathname = '/start'
    url.search = `?next=${encodeURIComponent(req.nextUrl.pathname)}`
    return NextResponse.redirect(url)
  }
  return NextResponse.next()
}

export const config = {
  // защищаем фронтовые роуты, исключая страницы для неавторизованных
  // (login/register/forgot-password/reset-password/verify-email),
  // публичную страницу объявления /listing, api, статику и метадата-ассеты
  matcher: [
    '/((?!login|register|forgot-password|reset-password|verify-email|listing|start|api|car-models|car-cards-dark|_next/static|_next/image|favicon.ico|icon).*)',
  ],
}
