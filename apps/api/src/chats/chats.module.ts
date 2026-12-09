import { Module } from '@nestjs/common'
import { ChatsController } from './chats.controller'
import { ChatsService } from './chats.service'
import { ChatsRepository } from './chats.repository'
import { MessagesRepository } from './messages.repository'

@Module({
  controllers: [ChatsController],
  providers: [ChatsService, ChatsRepository, MessagesRepository],
})
export class ChatsModule {}
