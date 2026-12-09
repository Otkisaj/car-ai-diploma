import { createParamDecorator, ExecutionContext } from '@nestjs/common'

export interface AuthUser {
  sub: number
  role: 'admin' | 'user'
  email: string
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser | undefined => {
    const req = ctx.switchToHttp().getRequest()
    return req.user
  },
)
