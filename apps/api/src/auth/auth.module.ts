import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule, type ThrottlerModuleOptions } from '@nestjs/throttler';
import { DatabaseThrottlerStorage } from '../common/database-throttler.storage.js';
import { DATABASE } from '../database/database.module.js';
import type { Database } from '../database/database.js';
import { AuthController } from './auth.controller.js';
import { AuthGuard } from './auth.guard.js';
import { AuthService } from './auth.service.js';

@Module({
  imports: [
    ThrottlerModule.forRootAsync({
      inject: [DATABASE],
      // Sign-up and login attempts per IP address.
      useFactory: (db: Database): ThrottlerModuleOptions => ({
        throttlers: [{ ttl: 60_000, limit: 10 }],
        storage: new DatabaseThrottlerStorage(db),
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, { provide: APP_GUARD, useClass: AuthGuard }],
})
export class AuthModule {}
