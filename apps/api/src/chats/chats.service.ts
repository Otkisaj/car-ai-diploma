import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common'
import { ChatSummary, Message } from '@car/shared'
import { AuthUser } from '../common/current-user.decorator'
import { ChatsRepository } from './chats.repository'
import { MessagesRepository } from './messages.repository'

@Injectable()
export class ChatsService {
  constructor(
    private readonly chats: ChatsRepository,
    private readonly messages: MessagesRepository,
  ) {}

  private async assertOwner(chatId: number, user: AuthUser): Promise<void> {
    const ownerId = await this.chats.findOwnerId(chatId)
    if (ownerId == null) throw new NotFoundException()
    if (user.role !== 'admin' && ownerId !== user.sub) throw new ForbiddenException()
  }

  list(userId: number): Promise<ChatSummary[]> {
    return this.chats.listByUser(userId)
  }

  create(userId: number, title?: string): Promise<{ id: number }> {
    return this.chats.createChat(userId, title)
  }

  async getMessages(chatId: number, user: AuthUser): Promise<Message[]> {
    await this.assertOwner(chatId, user)
    return this.messages.listByChat(chatId)
  }

  async saveMessages(chatId: number, user: AuthUser, messages: Message[]): Promise<void> {
    await this.assertOwner(chatId, user)
    await this.messages.upsertMany(chatId, user.sub, messages)
  }

  async deleteChat(chatId: number, user: AuthUser): Promise<void> {
    await this.assertOwner(chatId, user)
    await this.chats.deleteChat(chatId)
  }
}
