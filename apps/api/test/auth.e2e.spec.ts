import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './create-app.js';

const ANA = {
  email: 'ana@example.com',
  username: 'Ana',
  password: 'correct horse',
  timezone: 'America/Argentina/Buenos_Aires',
};

let app: NestExpressApplication;
let ip = 0;

/** Each call comes from a new IP address, so that tests do not share a rate limit. */
const post = (path: string, body: object, address = `10.0.0.${++ip}`) =>
  request(app.getHttpServer()).post(path).set('X-Forwarded-For', address).send(body);

beforeAll(async () => {
  app = await createApp();
  await post('/api/auth/register', ANA).expect(201);
});

afterAll(() => app.close());

describe('sign-up', () => {
  it('opens a session with an HttpOnly cookie and never returns the password', async () => {
    const response = await post('/api/auth/register', { ...ANA, email: 'BETO@example.com ' });
    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: expect.any(String),
      email: 'beto@example.com',
      username: 'Ana',
      timezone: ANA.timezone,
    });
    expect(response.headers['set-cookie']![0]).toMatch(/HttpOnly; SameSite=Lax/);
  });

  it('rejects an email that is already taken, whatever its case', async () => {
    const response = await post('/api/auth/register', { ...ANA, email: 'Ana@Example.com' });
    expect(response.status).toBe(409);
    expect(response.body).toEqual({ code: 'EMAIL_TAKEN' });
  });

  it.each([
    ['a short password', { password: 'short' }],
    ['a malformed email', { email: 'ana' }],
    ['a blank username', { username: '   ' }],
    ['an unknown timezone', { timezone: 'Mars/Olympus' }],
    ['unexpected fields', { isAdmin: true }],
  ])('rejects %s', async (_, change) => {
    const response = await post('/api/auth/register', {
      ...ANA,
      email: 'x@example.com',
      ...change,
    });
    expect(response.status).toBe(400);
    expect(response.body).toEqual({ code: 'INVALID_INPUT' });
  });
});

describe('login', () => {
  const login = (change: object = {}, address?: string) => {
    const { email, password, timezone } = ANA;
    return post('/api/auth/login', { email, password, timezone, ...change }, address);
  };

  it('answers the same for a wrong password and for an unknown email', async () => {
    for (const change of [{ password: 'wrong horse' }, { email: 'nobody@example.com' }]) {
      const response = await login(change);
      expect(response.status).toBe(401);
      expect(response.body).toEqual({ code: 'INVALID_CREDENTIALS' });
    }
  });

  it('keeps the session until logout', async () => {
    const agent = request.agent(app.getHttpServer());
    const { email, password, timezone } = ANA;
    await agent.get('/api/auth/me').expect(401, { code: 'UNAUTHENTICATED' });

    const { headers } = await agent
      .post('/api/auth/login')
      .set('X-Forwarded-For', '10.1.0.1')
      .send({ email, password, timezone })
      .expect(200);
    const me = await agent.get('/api/auth/me').expect(200);
    expect(me.body.username).toBe('Ana');

    await agent.post('/api/auth/logout').expect(204);
    await agent.get('/api/auth/me').expect(401);
    // The token itself is dead too, not just the cookie.
    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Cookie', headers['set-cookie']![0]!.split(';')[0]!)
      .expect(401);
  });

  it('updates the timezone', async () => {
    const agent = request.agent(app.getHttpServer());
    const { email, password } = ANA;
    await agent
      .post('/api/auth/login')
      .set('X-Forwarded-For', '10.1.0.2')
      .send({ email, password, timezone: 'Europe/Madrid' })
      .expect(200);
    expect((await agent.get('/api/auth/me')).body.timezone).toBe('Europe/Madrid');
    await agent.patch('/api/auth/me').send({ timezone: 'Asia/Tokyo' }).expect(200);
    expect((await agent.get('/api/auth/me')).body.timezone).toBe('Asia/Tokyo');
  });

  it('limits attempts per IP address', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) {
      statuses.push((await login({ password: 'wrong horse' }, '10.2.0.1')).status);
    }
    expect(statuses).toEqual([...Array<number>(10).fill(401), 429]);
    await login({}, '10.2.0.2').expect(200);
  });
});
