import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common'
import {
  CreateChatInput,
  CreateChatSchema,
  SaveMessagesInput,
  SaveMessagesSchema,
} from '@car/shared'
import { ZodValidationPipe } from '../common/zod-validation.pipe'
import { JwtAuthGuard } from '../common/jwt-auth.guard'
import { AuthUser, CurrentUser } from '../common/current-user.decorator'
import { ChatsService } from './chats.service'

@Controller('chats')
@UseGuards(JwtAuthGuard)
export class ChatsController {
  constructor(private readonly chats: ChatsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.chats.list(user.sub)
  }

  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(CreateChatSchema)) body: CreateChatInput,
  ) {
    return this.chats.create(user.sub, body.title)
  }

  @Get(':id/messages')
  getMessages(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.chats.getMessages(id, user)
  }

  @Put(':id/messages')
  async saveMessages(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(SaveMessagesSchema)) body: SaveMessagesInput,
  ) {
    await this.chats.saveMessages(id, user, body.messages)
    return { ok: true }
  }

  @Delete(':id')
  async deleteChat(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    await this.chats.deleteChat(id, user)
    return { ok: true }
  }
}
