import { Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import nodemailer, { type SendMailOptions, type Transporter } from 'nodemailer'

export type MailLocale = 'pl' | 'en' | 'ru'
export function parseMailLocale(value?: string): MailLocale {
  const code = value?.toLowerCase().split(/[,-]/)[0].trim().split('-')[0]
  return code === 'en' || code === 'ru' ? code : 'pl'
}

const copy = {
  pl: {
    verifySubject: 'Potwierdź adres e-mail w CarSearch',
    verifyHeading: 'Witamy w CarSearch',
    verifyIntro: 'Potwierdź adres e-mail, klikając poniższy link:',
    resetSubject: 'Zresetuj hasło CarSearch',
    resetHeading: 'Zresetuj hasło CarSearch',
    resetIntro: 'Poproszono o zresetowanie hasła. Link wygaśnie za godzinę.',
  },
  en: {
    verifySubject: 'Verify your CarSearch email',
    verifyHeading: 'Welcome to CarSearch',
    verifyIntro: 'Confirm your email address by following the link below:',
    resetSubject: 'Reset your CarSearch password',
    resetHeading: 'Reset your CarSearch password',
    resetIntro: 'You requested a password reset. This link expires in 1 hour.',
  },
  ru: {
    verifySubject: 'Подтвердите почту в CarSearch',
    verifyHeading: 'Добро пожаловать в CarSearch',
    verifyIntro: 'Подтвердите адрес почты по ссылке ниже:',
    resetSubject: 'Сброс пароля CarSearch',
    resetHeading: 'Сброс пароля CarSearch',
    resetIntro: 'Вы запросили сброс пароля. Ссылка действительна один час.',
  },
} as const

// dev: Ethereal — письма не уходят реально, в консоль печатается preview-ссылка (зеркало payload.config).
// Транспорт создаётся лениво при первой отправке, поэтому boot/seed не ходят в сеть.
@Injectable()
export class MailService {
  private transportPromise?: Promise<Transporter>
  private get from() {
    const user = this.config.get<string>('SMTP_USER')
    return this.config.get<string>('MAIL_TRANSPORT') === 'gmail' && user
      ? `CarSearch <${user}>`
      : 'CarSearch <noreply@carsearch.local>'
  }

  // в тестах сохраняем отправленные токены, чтобы smoke-тест мог завершить verify/reset флоу
  readonly sent: { to: string; token: string; type: 'verify' | 'reset' }[] = []

  constructor(private readonly config: ConfigService) {}

  private async getTransport(): Promise<Transporter> {
    try {
      return await (this.transportPromise ??= this.createTransport())
    } catch (error) {
      this.transportPromise = undefined
      throw error
    }
  }

  private async createTransport(): Promise<Transporter> {
    if (this.config.get<string>('NODE_ENV') === 'test') {
      return nodemailer.createTransport({ jsonTransport: true })
    }
    // MAIL_TRANSPORT=gmail — реальная отправка через Gmail SMTP (нужен App Password)
    const user = this.config.get<string>('SMTP_USER')
    const pass = this.config.get<string>('SMTP_APP_PASSWORD')
    const mode = this.config.get<string>('MAIL_TRANSPORT') ?? 'ethereal'
    if (mode === 'gmail') {
      if (!user || !pass) throw new Error('Gmail mail transport requires SMTP_USER and SMTP_APP_PASSWORD')
      return nodemailer.createTransport({ service: 'gmail', auth: { user, pass } })
    }
    if (mode !== 'ethereal') throw new Error(`Unsupported mail transport: ${mode}`)
    const account = await nodemailer.createTestAccount()
    const transport = nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      secure: false,
      auth: { user: account.user, pass: account.pass },
    })
    const send = transport.sendMail.bind(transport)
    transport.sendMail = (async (mail: SendMailOptions) => {
      const info = await send(mail)
      const url = nodemailer.getTestMessageUrl(info)
      if (url) console.info(`\n\x1b[1;30;102m 📧 EMAIL PREVIEW \x1b[0m \x1b[1;4;96m${url}\x1b[0m\n`)
      return info
    }) as typeof transport.sendMail
    return transport
  }

  private link(path: string, token: string): string {
    const base = this.config.get<string>('FRONTEND_URL') ?? 'http://localhost:3000'
    return `${base}${path}?token=${encodeURIComponent(token)}`
  }

  private record(to: string, token: string, type: 'verify' | 'reset') {
    if (this.config.get<string>('NODE_ENV') === 'test') this.sent.push({ to, token, type })
  }

  // Полноценный HTML-документ (DOCTYPE/charset/body) + plaintext-альтернатива — иначе часть
  // почтовых клиентов не рендерит голый фрагмент и приходится переключаться в plaintext.
  private buildEmail(opts: { heading: string; intro: string; url: string; locale: MailLocale }): {
    html: string
    text: string
  } {
    const { heading, intro, url, locale } = opts
    const html = `<!DOCTYPE html>
<html lang="${locale}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${heading}</title>
  </head>
  <body style="font-family: Arial, sans-serif; color: #111; line-height: 1.5;">
    <h2 style="margin: 0 0 12px;">${heading}</h2>
    <p style="margin: 0 0 16px;">${intro}</p>
    <p style="margin: 0 0 16px;">
      <a href="${url}" style="color: #2563eb;">${url}</a>
    </p>
  </body>
</html>`
    const text = `${heading}\n\n${intro}\n\n${url}\n`
    return { html, text }
  }

  async sendVerification(to: string, rawToken: string, locale: MailLocale = 'pl'): Promise<void> {
    const url = this.link('/verify-email', rawToken)
    this.record(to, rawToken, 'verify')
    const transport = await this.getTransport()
    const { html, text } = this.buildEmail({ heading: copy[locale].verifyHeading, intro: copy[locale].verifyIntro, url, locale })
    await transport.sendMail({ from: this.from, to, subject: copy[locale].verifySubject, html, text })
  }

  async sendPasswordReset(to: string, rawToken: string, locale: MailLocale = 'pl'): Promise<void> {
    const url = this.link('/reset-password', rawToken)
    this.record(to, rawToken, 'reset')
    const transport = await this.getTransport()
    const { html, text } = this.buildEmail({ heading: copy[locale].resetHeading, intro: copy[locale].resetIntro, url, locale })
    await transport.sendMail({ from: this.from, to, subject: copy[locale].resetSubject, html, text })
  }
}
