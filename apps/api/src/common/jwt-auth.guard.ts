import { CanActivate, ExecutionContext, ForbiddenException, Inject, Injectable, UnauthorizedException } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { Pool } from 'pg'
import { PG_POOL } from '../database/database.constants'

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    @Inject(PG_POOL) private readonly pool: Pool,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest()
    const header: string | undefined = req.headers.authorization
    if (!header?.startsWith('Bearer ')) throw new UnauthorizedException()
    try {
      req.user = await this.jwt.verifyAsync(header.slice(7))
    } catch {
      throw new UnauthorizedException()
    }
    // rola i blokada z bazy, nie z tokenu: zmiany w panelu admina działają od razu
    const res = await this.pool.query<{ role: 'admin' | 'user'; is_blocked: boolean }>(
      'SELECT role, is_blocked FROM users WHERE id = $1',
      [req.user.sub],
    )
    const row = res.rows[0]
    if (!row) throw new UnauthorizedException()
    if (row.is_blocked) throw new ForbiddenException('Account is blocked')
    req.user.role = row.role
    return true
  }
}
