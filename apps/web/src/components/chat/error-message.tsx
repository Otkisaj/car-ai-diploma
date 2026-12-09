'use client'

import { AlertCircle, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useLanguage } from '@/components/language-provider'

export function ErrorMessage({ error, onRetry }: { error?: Error; onRetry: () => void }) {
  const { t } = useLanguage()
  return (
    <Card className="border-destructive/50 bg-destructive/5 text-destructive flex flex-row items-start gap-3 p-4">
      <AlertCircle className="mt-0.5 size-5 shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="font-medium">{t('somethingWrong')}</p>
        <p className="text-destructive/80 mt-1 text-sm break-words">
          {error?.message || t('failedResponse')}
        </p>
      </div>
      <Button
        size="sm"
        variant="outline"
        className="border-destructive/50 text-destructive hover:bg-destructive/10 shrink-0"
        onClick={onRetry}
      >
        <RotateCcw className="size-4" />
        {t('retry')}
      </Button>
    </Card>
  )
}
