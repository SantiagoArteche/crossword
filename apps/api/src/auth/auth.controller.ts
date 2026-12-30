import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { User } from '@tintas/contracts';
import type { Request, Response } from 'express';
import { LoginDto, RegisterDto, UpdateUserDto } from './auth.dto.js';
import { CurrentUser, Public } from './auth.guard.js';
import { AuthService } from './auth.service.js';
import { clearSessionCookie, readSessionCookie, setSessionCookie } from './session-cookie.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('register')
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<User> {
    const user = await this.auth.register(dto);
    setSessionCookie(response, await this.auth.createSession(user.id));
    return user;
  }

  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<User> {
    const user = await this.auth.login(dto);
    setSessionCookie(response, await this.auth.createSession(user.id));
    return user;
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const token = readSessionCookie(request);
    if (token) await this.auth.deleteSession(token);
    clearSessionCookie(response);
  }

  @Get('me')
  me(@CurrentUser() user: User): User {
    return user;
  }

  @Patch('me')
  update(@CurrentUser() user: User, @Body() dto: UpdateUserDto): Promise<User> {
    return this.auth.updateUser(user.id, dto);
  }
}
