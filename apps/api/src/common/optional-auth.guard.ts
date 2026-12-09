import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'

// Прикрепляет user, если валидный Bearer есть; иначе пропускает без 401 (для публичного поиска машин).
@Injectable()
export class OptionalAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest()
    const header: string | undefined = req.headers.authorization
    if (header?.startsWith('Bearer ')) {
      try {
        req.user = await this.jwt.verifyAsync(header.slice(7))
      } catch {
        // игнорируем — авторизация необязательна
      }
    }
    return true
  }
}
