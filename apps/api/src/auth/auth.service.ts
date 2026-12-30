import { createHash, randomBytes } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import type { User } from '@tintas/contracts';
import { and, eq, gt, lt } from 'drizzle-orm';
import { ApiException } from '../common/api-exception.js';
import { InjectDatabase } from '../database/database.module.js';
import type { Database } from '../database/database.js';
import { rateLimits, sessions, users } from '../database/schema.js';
import type { LoginDto, RegisterDto, UpdateUserDto } from './auth.dto.js';
import { hashPassword, verifyPassword } from './password.js';

export const SESSION_DURATION_MS = 90 * 24 * 60 * 60 * 1000;

const USER_COLUMNS = {
  id: users.id,
  email: users.email,
  username: users.username,
  timezone: users.timezone,
};

/** Verified against when the email is unknown, so both failures take the same time. */
const decoyHash = hashPassword(randomBytes(16).toString('hex'));

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

@Injectable()
export class AuthService {
  constructor(@InjectDatabase() private readonly db: Database) {}

  async register({ email, username, password, timezone }: RegisterDto): Promise<User> {
    const [user] = await this.db
      .insert(users)
      .values({ email, username, timezone, passwordHash: await hashPassword(password) })
      .onConflictDoNothing()
      .returning(USER_COLUMNS);
    if (!user) throw new ApiException(HttpStatus.CONFLICT, 'EMAIL_TAKEN');
    return user;
  }

  async login({ email, password, timezone }: LoginDto): Promise<User> {
    const [found] = await this.db
      .select({ id: users.id, passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.email, email));
    const matches = await verifyPassword(password, found?.passwordHash ?? (await decoyHash));
    if (!found || !matches) {
      throw new ApiException(HttpStatus.UNAUTHORIZED, 'INVALID_CREDENTIALS');
    }
    return this.updateUser(found.id, { timezone });
  }

  async updateUser(userId: string, { timezone }: UpdateUserDto): Promise<User> {
    const [user] = await this.db
      .update(users)
      .set({ timezone })
      .where(eq(users.id, userId))
      .returning(USER_COLUMNS);
    if (!user) throw new ApiException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
    return user;
  }

  async createSession(userId: string): Promise<string> {
    const token = randomBytes(32).toString('base64url');
    const now = new Date();
    await this.db.insert(sessions).values({
      tokenHash: hashToken(token),
      userId,
      expiresAt: new Date(now.getTime() + SESSION_DURATION_MS),
    });
    await this.db.delete(sessions).where(lt(sessions.expiresAt, now));
    await this.db.delete(rateLimits).where(lt(rateLimits.expiresAt, now));
    return token;
  }

  async findSessionUser(token: string): Promise<User | undefined> {
    const [user] = await this.db
      .select(USER_COLUMNS)
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, new Date())));
    return user;
  }

  async deleteSession(token: string): Promise<void> {
    await this.db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
  }
}
