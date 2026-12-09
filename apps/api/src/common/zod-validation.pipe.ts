import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common'
import { ZodType } from 'zod'

@Injectable()
export class ZodValidationPipe implements PipeTransform {
  constructor(private readonly schema: ZodType) {}

  transform(value: unknown) {
    const result = this.schema.safeParse(value)
    if (!result.success) {
      // строкой, а не массивом issues — иначе фильтр не достанет message и на фронт уйдёт объект
      const message = result.error.issues.map((issue) => issue.message).join(', ')
      throw new BadRequestException(message)
    }
    return result.data
  }
}
