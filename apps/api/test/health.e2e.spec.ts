import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from './create-app.js';

let app: NestExpressApplication;

beforeAll(async () => {
  app = await createApp();
});

afterAll(() => app.close());

it('GET /api/health answers ok without a session', async () => {
  const response = await request(app.getHttpServer()).get('/api/health').expect(200);
  expect(response.body).toEqual({ status: 'ok' });
});
