import { Inject, Injectable } from '@nestjs/common'
import { Pool } from 'pg'
import { AdminStats, AdminUser, AdminUserPatch, AdminUsersPage, AdminUsersQuery } from '@car/shared'
import { PG_POOL } from '../database/database.constants'

@Injectable()
export class AdminRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async users(q: AdminUsersQuery, pageSize = 25): Promise<AdminUsersPage> {
    const cond: string[] = []
    const params: unknown[] = []
    if (q.type === 'registered') cond.push('NOT u.is_guest')
    if (q.type === 'guests') cond.push('u.is_guest')
    if (q.type === 'admins') cond.push(`u.role = 'admin'`)
    if (q.type === 'blocked') cond.push('u.is_blocked')
    if (q.q) {
      params.push(`%${q.q}%`)
      cond.push(`u.email ILIKE $${params.length}`)
    }
    const where = cond.length ? `WHERE ${cond.join(' AND ')}` : ''
    const total = (await this.pool.query<{ n: number }>(`SELECT COUNT(*)::int AS n FROM users u ${where}`, params))
      .rows[0].n
    const res = await this.pool.query<AdminUser>(
      `SELECT u.id, u.email, u.role, u.email_verified, u.is_guest, u.is_blocked, u.created_at,
              (SELECT COUNT(*)::int FROM chats c WHERE c.user_id = u.id) AS chats,
              (SELECT COUNT(*)::int FROM messages m WHERE m.user_id = u.id AND m.role = 'user') AS messages,
              (SELECT COUNT(*)::int FROM favorites f WHERE f.user_id = u.id) AS favorites,
              (SELECT MAX(c.updated_at) FROM chats c WHERE c.user_id = u.id) AS last_active
       FROM users u ${where}
       ORDER BY u.created_at DESC, u.id DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, pageSize, (q.page - 1) * pageSize],
    )
    return { docs: res.rows, total, page: q.page, totalPages: Math.max(1, Math.ceil(total / pageSize)) }
  }

  async userById(id: number): Promise<{ id: number; role: string; is_guest: boolean } | null> {
    const res = await this.pool.query('SELECT id, role, is_guest FROM users WHERE id = $1', [id])
    return res.rows[0] ?? null
  }

  async countAdmins(): Promise<number> {
    const res = await this.pool.query<{ n: number }>(
      `SELECT COUNT(*)::int AS n FROM users WHERE role = 'admin' AND NOT is_blocked`,
    )
    return res.rows[0].n
  }

  async patchUser(id: number, patch: AdminUserPatch): Promise<void> {
    const sets: string[] = []
    const params: unknown[] = []
    for (const key of ['role', 'is_blocked', 'email_verified'] as const) {
      if (patch[key] === undefined) continue
      params.push(patch[key])
      sets.push(`${key} = $${params.length}`)
    }
    params.push(id)
    await this.pool.query(
      `UPDATE users SET ${sets.join(', ')}, updated_at = now() WHERE id = $${params.length}`,
      params,
    )
  }

  /** Usunięcie konta — czaty, wiadomości, ulubione i alerty usuwają się kaskadowo. */
  async removeUser(id: number): Promise<boolean> {
    const res = await this.pool.query('DELETE FROM users WHERE id = $1', [id])
    return (res.rowCount ?? 0) > 0
  }

  async stats(): Promise<AdminStats> {
    const res = await this.pool.query<AdminStats>(
      `SELECT
         (SELECT COUNT(*)::int FROM users WHERE NOT is_guest) AS users,
         (SELECT COUNT(*)::int FROM users WHERE is_guest) AS guests,
         (SELECT COUNT(*)::int FROM users WHERE role = 'admin') AS admins,
         (SELECT COUNT(*)::int FROM users WHERE is_blocked) AS blocked,
         (SELECT COUNT(*)::int FROM users WHERE NOT is_guest AND created_at > now() - interval '7 days') AS "newUsers7d",
         (SELECT COUNT(*)::int FROM cars WHERE is_active) AS "carsActive",
         (SELECT COUNT(*)::int FROM cars WHERE NOT is_active) AS "carsInactive",
         (SELECT COUNT(*)::int FROM cars WHERE image LIKE '/car-models/%') AS "carsWithPhoto",
         (SELECT COUNT(*)::int FROM price_history WHERE changed_at > now() - interval '7 days') AS "priceDrops7d",
         (SELECT COUNT(*)::int FROM chats) AS chats,
         (SELECT COUNT(*)::int FROM messages WHERE created_at > now() - interval '24 hours') AS "messages24h",
         (SELECT COUNT(*)::int FROM ai_requests WHERE created_at > now() - interval '24 hours') AS "aiRequests24h",
         (SELECT COUNT(*)::int FROM favorites) AS favorites,
         (SELECT COUNT(*)::int FROM saved_searches) AS "savedSearches"`,
    )
    return res.rows[0]
  }
}
