import React from 'react'
import { cookies } from 'next/headers'
import { JetBrains_Mono } from 'next/font/google'
import './styles.css'
import { Providers } from '@/components/providers'
import { cn } from '@/lib/utils'
import { LOCALE_COOKIE, parseLocale, translate } from '@/lib/i18n'

const jetBrainsMono = JetBrains_Mono({
  subsets: ['latin', 'latin-ext', 'cyrillic'],
  variable: '--font-jetbrains-mono',
})

export async function generateMetadata() {
  const locale = parseLocale((await cookies()).get(LOCALE_COOKIE)?.value)
  return { description: translate(locale, 'siteDescription'), title: 'CarSearch' }
}

export default async function RootLayout(props: { children: React.ReactNode }) {
  const { children } = props
  const locale = parseLocale((await cookies()).get(LOCALE_COOKIE)?.value)

  return (
    <html lang={locale} className={cn(jetBrainsMono.variable, 'dark')}>
      <body className={jetBrainsMono.className}>
        <Providers initialLocale={locale}>
          <main>{children}</main>
        </Providers>
      </body>
    </html>
  )
}
