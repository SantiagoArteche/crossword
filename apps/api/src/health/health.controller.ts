import { Controller, Get } from '@nestjs/common';
import type { HealthResponse } from '@tintas/contracts';
import { Public } from '../auth/auth.guard.js';

@Public()
@Controller('health')
export class HealthController {
  @Get()
  check(): HealthResponse {
    return { status: 'ok' };
  }
}
