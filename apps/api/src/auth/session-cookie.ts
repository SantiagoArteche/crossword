import type { CookieOptions, Request, Response } from 'express';
import { SESSION_DURATION_MS } from './auth.service.js';

const NAME = 'tintas_session';

const options = (): CookieOptions => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/api',
});

export function readSessionCookie(request: Request): string | undefined {
  const token = (request.cookies as Record<string, unknown>)[NAME];
  return typeof token === 'string' ? token : undefined;
}

export function setSessionCookie(response: Response, token: string): void {
  response.cookie(NAME, token, { ...options(), maxAge: SESSION_DURATION_MS });
}

export function clearSessionCookie(response: Response): void {
  response.clearCookie(NAME, options());
}
