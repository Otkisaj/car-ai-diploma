import { createHash, randomBytes } from 'crypto'

// raw уходит в письмо, в БД хранится только sha256-хеш
export function generateToken(): { raw: string; hash: string } {
  const raw = randomBytes(32).toString('hex')
  return { raw, hash: hashToken(raw) }
}

export function hashToken(raw: string): string {
  return createHash('sha256').update(raw).digest('hex')
}
