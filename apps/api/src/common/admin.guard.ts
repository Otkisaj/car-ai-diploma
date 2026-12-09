import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common'

// Ставится после JwtAuthGuard (он кладёт req.user).
@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const user = ctx.switchToHttp().getRequest().user
    if (user?.role !== 'admin') throw new ForbiddenException()
    return true
  }
}
