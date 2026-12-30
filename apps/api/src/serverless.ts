import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Express } from 'express';
import { createApp } from './create-app.js';

let server: Promise<Express> | undefined;

async function start(): Promise<Express> {
  const app = await createApp();
  await app.init();
  return app.getHttpAdapter().getInstance();
}

/** Entry point on Vercel. The application is created once and reused while the instance lives. */
export default async function handler(
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  server ??= start();
  try {
    (await server)(request, response);
  } catch (error) {
    server = undefined; // The next request tries to start again.
    throw error;
  }
}
