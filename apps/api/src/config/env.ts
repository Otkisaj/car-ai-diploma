import { z } from 'zod'

const EnvSchema = z.object({
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(1),
  FRONTEND_URL: z.string().default('http://localhost:3000'),
  PORT: z.coerce.number().default(3001),
  NODE_ENV: z.string().default('development'),
  ADMIN_EMAIL: z.string().optional(),
  ADMIN_PASSWORD: z.string().optional(),
  MAIL_TRANSPORT: z.enum(['ethereal', 'gmail']).default('ethereal'),
  AUTH_EMAIL_PROVIDER: z.enum(['smtp', 'supabase']).default('smtp'),
  NEXT_PUBLIC_SUPABASE_URL: z.string().optional(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_APP_PASSWORD: z.string().optional(),
  REQUIRE_EMAIL_VERIFICATION: z.enum(['true', 'false']).default('false'),
  SEED_COUNT: z.coerce.number().default(1000),
  SEED_FRESH: z.string().optional(),
  INGEST_ENABLED: z.string().optional(),
  INGEST_CRON: z.string().optional(),
  INGEST_BATCH: z.coerce.number().optional(),
  INGEST_DEACTIVATE: z.coerce.number().optional(),
  INGEST_PRICE_DROPS: z.coerce.number().optional(),
})

export type Env = z.infer<typeof EnvSchema>

// Используется как ConfigModule validate — падаем на старте, если env невалиден.
export function validateEnv(config: Record<string, unknown>): Record<string, unknown> {
  const env = EnvSchema.parse(config)
  if (env.AUTH_EMAIL_PROVIDER === 'supabase' && (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)) {
    throw new Error('Supabase email requires the project URL and publishable key')
  }
  if (env.AUTH_EMAIL_PROVIDER === 'smtp' && env.MAIL_TRANSPORT === 'gmail' && (!env.SMTP_USER || !env.SMTP_APP_PASSWORD)) {
    throw new Error('MAIL_TRANSPORT=gmail requires SMTP_USER and SMTP_APP_PASSWORD')
  }
  return config
}
