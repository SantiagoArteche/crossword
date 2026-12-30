import { Controller, Get } from '@nestjs/common';
import type { Stats, User } from '@tintas/contracts';
import { CurrentUser } from '../auth/auth.guard.js';
import { StatsService } from './stats.service.js';

@Controller('stats')
export class StatsController {
  constructor(private readonly stats: StatsService) {}

  @Get()
  find(@CurrentUser() user: User): Promise<Stats> {
    return this.stats.statsOf(user);
  }
}
