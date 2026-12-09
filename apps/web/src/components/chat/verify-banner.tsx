'use client'

import { useState } from 'react'
import { resendVerification } from '@/actions/auth'
import { Button } from '@/components/ui/button'
import { useLanguage } from '@/components/language-provider'

export function VerifyBanner({ email }: { email: string }) {
  const { t } = useLanguage()
  const [sent, setSent] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const resend = async () => {
    setPending(true)
    setError(null)
    const result = await resendVerification({ email })
    setPending(false)
    if ('error' in result) setError(result.error)
    else setSent(true)
  }

  return (
    <div className="border-brand/40 bg-brand/10 mx-auto mb-3 flex w-full max-w-4xl items-center justify-between gap-3 rounded-md border px-4 py-2 text-sm">
      <span className="text-muted-foreground">
        {t('confirmEmailUseChat', { email })}
        {error && <span className="text-destructive mt-1 block">{error}</span>}
      </span>
      <Button size="sm" variant="outline" disabled={pending || sent} onClick={resend}>
        {sent ? t('sent') : pending ? t('sending') : t('resend')}
      </Button>
    </div>
  )
}
