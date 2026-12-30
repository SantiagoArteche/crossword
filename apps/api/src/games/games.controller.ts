import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { CheckResponse, Game, GameSummary, User } from '@tintas/contracts';
import { CurrentUser } from '../auth/auth.guard.js';
import { CreateGameDto, DailyGameDto, HintDto, SaveGameDto } from './games.dto.js';
import { GamesService } from './games.service.js';

@Controller('games')
export class GamesController {
  constructor(private readonly games: GamesService) {}

  @Get()
  list(@CurrentUser() user: User): Promise<GameSummary[]> {
    return this.games.list(user);
  }

  @UseGuards(ThrottlerGuard)
  @Post()
  create(@CurrentUser() user: User, @Body() dto: CreateGameDto): Promise<Game> {
    return this.games.create(user, dto);
  }

  @Post('daily')
  @HttpCode(HttpStatus.OK)
  openDaily(@CurrentUser() user: User, @Body() dto: DailyGameDto): Promise<Game> {
    return this.games.openDaily(user, dto);
  }

  @Get(':id')
  find(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string): Promise<Game> {
    return this.games.find(user, id);
  }

  @Put(':id/letters')
  save(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SaveGameDto,
  ): Promise<Game> {
    return this.games.save(user, id, dto);
  }

  @Post(':id/check')
  @HttpCode(HttpStatus.OK)
  check(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SaveGameDto,
  ): Promise<CheckResponse> {
    return this.games.check(user, id, dto);
  }

  @Post(':id/hint')
  @HttpCode(HttpStatus.OK)
  hint(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: HintDto,
  ): Promise<Game> {
    return this.games.hint(user, id, dto);
  }
}
