import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/node-postgres';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { Pool } from 'pg';
import * as schema from './schema.js';

export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;

export interface DatabaseConnection {
  db: Database;
  close: () => Promise<void>;
}

export const MIGRATIONS_FOLDER = fileURLToPath(new URL('../../drizzle', import.meta.url));

/** Column names are camelCase in code and snake_case in the database. */
export const DRIZZLE_CONFIG = { schema, casing: 'snake_case' } as const;

export async function connect(url: string | undefined): Promise<DatabaseConnection> {
  if (url) {
    // Few connections per instance: serverless scales by adding instances.
    const pool = new Pool({ connectionString: url, max: 5, idleTimeoutMillis: 10_000 });
    return { db: drizzle(pool, DRIZZLE_CONFIG), close: () => pool.end() };
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('DATABASE_URL is required in production');
  }
  return connectEmbedded(process.env.NODE_ENV === 'test' ? undefined : '.pglite');
}

/** Embedded Postgres, so that development and tests need no setup. */
async function connectEmbedded(dataDir: string | undefined): Promise<DatabaseConnection> {
  const { PGlite } = await import('@electric-sql/pglite');
  const { drizzle } = await import('drizzle-orm/pglite');
  const { migrate } = await import('drizzle-orm/pglite/migrator');
  const client = new PGlite(dataDir);
  const db = drizzle(client, DRIZZLE_CONFIG);
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  return { db, close: () => client.close() };
}
