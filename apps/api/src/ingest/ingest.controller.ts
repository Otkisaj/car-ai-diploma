import { Controller, Post, UseGuards } from '@nestjs/common'
import { JwtAuthGuard } from '../common/jwt-auth.guard'
import { AdminGuard } from '../common/admin.guard'
import { IngestService } from './ingest.service'

// Ручной запуск импорта (для демонстрации на защите) — только для админа.
@Controller('ingest')
@UseGuards(JwtAuthGuard, AdminGuard)
export class IngestController {
  constructor(private readonly ingest: IngestService) {}

  @Post('run')
  run() {
    return this.ingest.run()
  }
}
