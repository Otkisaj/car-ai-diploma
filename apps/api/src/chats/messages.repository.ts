import { Inject, Injectable } from '@nestjs/common'
import { Pool } from 'pg'
import { Message } from '@car/shared'
import { PG_POOL } from '../database/database.constants'

@Injectable()
export class MessagesRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async listByChat(chatId: number): Promise<Message[]> {
    const res = await this.pool.query<Message>(
      `SELECT message_id AS "id", role, parts FROM messages WHERE chat_id = $1 ORDER BY "order"`,
      [chatId],
    )
    return res.rows
  }

  // upsert по (chat_id, message_id): новые добавляем с инкрементом order, существующим обновляем parts.
  // в конце бампаем chats.updated_at (ключ сортировки сайдбара). Всё в одной транзакции.
  async upsertMany(chatId: number, userId: number, messages: Message[]): Promise<void> {
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      const maxRes = await client.query<{ m: number }>(
        `SELECT COALESCE(MAX("order") + 1, 0) AS m FROM messages WHERE chat_id = $1`,
        [chatId],
      )
      let order = maxRes.rows[0].m

      for (const msg of messages) {
        const role = msg.role === 'assistant' ? 'assistant' : 'user'
        const parts = JSON.stringify(msg.parts)
        const ins = await client.query(
          `INSERT INTO messages (chat_id, user_id, role, message_id, parts, "order")
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (chat_id, message_id) DO NOTHING
           RETURNING id`,
          [chatId, userId, role, msg.id, parts, order],
        )
        if (ins.rowCount) {
          order++
        } else {
          await client.query(
            `UPDATE messages SET parts = $1, updated_at = now() WHERE chat_id = $2 AND message_id = $3`,
            [parts, chatId, msg.id],
          )
        }
      }

      await client.query(`UPDATE chats SET updated_at = now() WHERE id = $1`, [chatId])
      await client.query('COMMIT')
    } catch (e) {
      await client.query('ROLLBACK')
      throw e
    } finally {
      client.release()
    }
  }
}
