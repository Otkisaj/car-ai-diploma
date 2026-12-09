import { Inject, Injectable } from '@nestjs/common'
import { Pool } from 'pg'
import { ChatSummary } from '@car/shared'
import { PG_POOL } from '../database/database.constants'

@Injectable()
export class ChatsRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async createChat(userId: number, title?: string): Promise<{ id: number }> {
    const res = await this.pool.query<{ id: number }>(
      `INSERT INTO chats (user_id, title) VALUES ($1, $2) RETURNING id`,
      [userId, title ?? null],
    )
    return { id: res.rows[0].id }
  }

  async listByUser(userId: number): Promise<ChatSummary[]> {
    const res = await this.pool.query<ChatSummary>(
      `SELECT id, title FROM chats WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 100`,
      [userId],
    )
    return res.rows
  }

  async findOwnerId(chatId: number): Promise<number | null> {
    const res = await this.pool.query<{ user_id: number }>(
      `SELECT user_id FROM chats WHERE id = $1`,
      [chatId],
    )
    return res.rows[0]?.user_id ?? null
  }

  async deleteChat(chatId: number): Promise<void> {
    await this.pool.query(`DELETE FROM chats WHERE id = $1`, [chatId])
  }
}
