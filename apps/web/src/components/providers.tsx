'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { LanguageProvider } from '@/components/language-provider'
import type { Locale } from '@/lib/i18n'

export function Providers({ children, initialLocale }: { children: React.ReactNode; initialLocale: Locale }) {
  const [queryClient] = useState(() => new QueryClient())
  return <LanguageProvider initialLocale={initialLocale}><QueryClientProvider client={queryClient}>{children}</QueryClientProvider></LanguageProvider>
}
