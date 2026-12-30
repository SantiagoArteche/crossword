import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Client } from 'pg';
import { MIGRATIONS_FOLDER } from './database.js';

const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) {
  console.warn('DATABASE_URL is not set: skipping migrations.');
} else {
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    // Two deployments may run this at once: the second one waits for the first.
    await client.query('select pg_advisory_lock(7461)');
    await migrate(drizzle(client), { migrationsFolder: MIGRATIONS_FOLDER });
    console.log('Migrations applied.');
  } finally {
    await client.end();
  }
}
