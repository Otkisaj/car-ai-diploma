import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put, UseGuards } from '@nestjs/common'
import { SavedSearchCreate, SavedSearchCreateSchema } from '@car/shared'
import { JwtAuthGuard } from '../common/jwt-auth.guard'
import { AuthUser, CurrentUser } from '../common/current-user.decorator'
import { ZodValidationPipe } from '../common/zod-validation.pipe'
import { AccountService } from './account.service'

/** Dane bieżącego użytkownika: ulubione, obserwowane wyszukiwania, powiadomienia. */
@Controller('me')
@UseGuards(JwtAuthGuard)
export class AccountController {
  constructor(private readonly account: AccountService) {}

  @Get('favorites')
  favorites(@CurrentUser() user: AuthUser) {
    return this.account.favorites(user.sub)
  }

  @Get('favorites/ids')
  favoriteIds(@CurrentUser() user: AuthUser) {
    return this.account.favoriteIds(user.sub)
  }

  @Put('favorites/:carId')
  addFavorite(@CurrentUser() user: AuthUser, @Param('carId') carId: string) {
    return this.account.addFavorite(user.sub, carId)
  }

  @Delete('favorites/:carId')
  removeFavorite(@CurrentUser() user: AuthUser, @Param('carId') carId: string) {
    return this.account.removeFavorite(user.sub, carId)
  }

  @Get('searches')
  searches(@CurrentUser() user: AuthUser) {
    return this.account.savedSearches(user.sub)
  }

  @Post('searches')
  addSearch(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(SavedSearchCreateSchema)) body: SavedSearchCreate,
  ) {
    return this.account.addSavedSearch(user.sub, body)
  }

  @Delete('searches/:id')
  removeSearch(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.account.removeSavedSearch(user.sub, id)
  }

  @Get('notifications')
  notifications(@CurrentUser() user: AuthUser) {
    return this.account.notifications(user.sub)
  }

  @Post('notifications/read')
  markRead(@CurrentUser() user: AuthUser) {
    return this.account.markAllRead(user.sub)
  }
}
