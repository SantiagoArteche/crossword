import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';

let app: NestExpressApplication;

beforeAll(async () => {
  const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = configureApp(module.createNestApplication<NestExpressApplication>());
  await app.init();
});

afterAll(() => app.close());

it('GET /api/health answers ok', async () => {
  const response = await request(app.getHttpServer()).get('/api/health').expect(200);
  expect(response.body).toEqual({ status: 'ok' });
});
