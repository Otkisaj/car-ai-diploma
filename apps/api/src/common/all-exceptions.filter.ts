import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common'
import { ZodError } from 'zod'

// Любую ошибку приводим к JSON { error } — фронтовый apiFetch читает именно это поле.
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse()

    if (exception instanceof ZodError) {
      return res
        .status(HttpStatus.BAD_REQUEST)
        .json({ error: 'Validation failed', issues: exception.issues })
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus()
      const body = exception.getResponse()
      const message =
        typeof body === 'string'
          ? body
          : ((body as { message?: string | string[] }).message ?? exception.message)
      return res
        .status(status)
        .json({ error: Array.isArray(message) ? message.join(', ') : message })
    }

    console.error('[api] unhandled exception:', exception)
    return res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ error: 'Internal server error' })
  }
}
