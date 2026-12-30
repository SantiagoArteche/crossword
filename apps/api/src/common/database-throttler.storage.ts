import type { ThrottlerStorage } from '@nestjs/throttler';
import { sql } from 'drizzle-orm';
import type { Database } from '../database/database.js';
import { rateLimits } from '../database/schema.js';

/** Counts requests in Postgres, since every serverless instance has its own memory. */
export class DatabaseThrottlerStorage implements ThrottlerStorage {
  constructor(private readonly db: Database) {}

  async increment(key: string, ttl: number, limit: number) {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + ttl);
    const expired = sql`${rateLimits.expiresAt} <= ${now.toISOString()}::timestamptz`;
    const [record] = await this.db
      .insert(rateLimits)
      .values({ key, hits: 1, expiresAt })
      .onConflictDoUpdate({
        target: rateLimits.key,
        set: {
          hits: sql`case when ${expired} then 1 else ${rateLimits.hits} + 1 end`,
          expiresAt: sql`case when ${expired} then excluded.expires_at else ${rateLimits.expiresAt} end`,
        },
      })
      .returning();

    const secondsLeft = Math.ceil((record!.expiresAt.getTime() - now.getTime()) / 1000);
    return {
      totalHits: record!.hits,
      timeToExpire: secondsLeft,
      isBlocked: record!.hits > limit,
      timeToBlockExpire: secondsLeft,
    };
  }
}
