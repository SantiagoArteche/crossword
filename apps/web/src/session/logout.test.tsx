import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { App } from '../App';

const USER = { id: '1', email: 'ana@example.com', username: 'Ana', timezone: 'UTC' };
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

const logout = vi.fn<() => Promise<Response>>();
const login = vi.fn<() => Promise<Response>>();

beforeEach(() => {
  localStorage.clear();
  history.replaceState(null, '', '/');
  logout.mockReset();
  login.mockReset().mockImplementation(() => Promise.resolve(json(USER)));
  vi.stubGlobal('fetch', (path: string, { method }: RequestInit) => {
    if (path === '/api/auth/logout') return logout();
    if (path === '/api/auth/login') return login();
    if (path === '/api/auth/me') return Promise.resolve(json(USER));
    if (path === '/api/games' && method === 'GET') return Promise.resolve(json([]));
    return new Promise(() => undefined);
  });
});

afterEach(cleanup);

it('leaves without waiting for the server, but a new login does wait', async () => {
  const { promise, resolve } = Promise.withResolvers<Response>();
  logout.mockReturnValue(promise);
  const user = userEvent.setup();
  render(<App />);
  await user.click(await screen.findByRole('button', { name: 'Salir' }));
  expect(await screen.findByRole('heading', { name: 'Seguí tu racha' })).toBeDefined();
  await waitFor(() => expect(logout).toHaveBeenCalledOnce());

  await user.type(screen.getByLabelText('Email'), USER.email);
  await user.type(screen.getByLabelText('Contraseña'), 'correct horse');
  await user.click(screen.getByRole('button', { name: 'Entrar' }));
  expect(login).not.toHaveBeenCalled();

  resolve(new Response(null, { status: 204 }));
  expect(await screen.findByRole('heading', { name: 'Elegí tus tintas' })).toBeDefined();
  expect(login).toHaveBeenCalledOnce();
});

it('goes back in when the session could not be closed', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true, advanceTimeDelta: 200 });
  logout.mockRejectedValue(new TypeError('offline'));
  render(<App />);
  (await screen.findByRole('button', { name: 'Salir' })).click();
  expect(await screen.findByRole('heading', { name: 'Seguí tu racha' })).toBeDefined();
  await vi.advanceTimersByTimeAsync(7000);
  expect(logout).toHaveBeenCalledTimes(3);
  expect(await screen.findByRole('heading', { name: 'Elegí tus tintas' })).toBeDefined();
  vi.useRealTimers();
});
