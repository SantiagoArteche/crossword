import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { App } from '../../App';

const json = (status: number, body: object) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockReset();
  fetchMock.mockImplementation(() => Promise.resolve(json(401, { code: 'UNAUTHENTICATED' })));
});

afterEach(cleanup);

it('sends visitors to the login page, in Spanish by default', async () => {
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Seguí tu racha' })).toBeDefined();
  expect(document.documentElement.lang).toBe('es-AR');
  expect(screen.getByRole('button', { name: 'Español' }).ariaPressed).toBe('true');
});

it('switches to English and remembers it', async () => {
  const user = userEvent.setup();
  const { unmount } = render(<App />);
  await user.click(await screen.findByRole('button', { name: 'English' }));
  expect(screen.getByRole('heading', { name: 'Keep your streak going' })).toBeDefined();
  expect(document.documentElement.lang).toBe('en');

  unmount();
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Keep your streak going' })).toBeDefined();
});

it('explains why the login failed', async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.type(await screen.findByLabelText('Email'), 'ana@example.com');
  await user.type(screen.getByLabelText('Contraseña'), 'wrong horse');
  fetchMock.mockResolvedValueOnce(json(401, { code: 'INVALID_CREDENTIALS' }));
  await user.click(screen.getByRole('button', { name: 'Entrar' }));

  const alert = await screen.findByRole('alert');
  expect(alert.textContent).toBe('El email o la contraseña no coinciden.');
  const [path, init] = fetchMock.mock.lastCall!;
  expect(path).toBe('/api/auth/login');
  expect(JSON.parse(init!.body as string)).toMatchObject({
    email: 'ana@example.com',
    timezone: expect.any(String),
  });
});
