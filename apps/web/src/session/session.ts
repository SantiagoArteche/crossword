import type { LoginRequest, RegisterRequest, User } from '@tintas/contracts';
import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import { meQuery } from '../api/queries';

export const browserTimezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export type Credentials =
  | ({ mode: 'login' } & Omit<LoginRequest, 'timezone'>)
  | ({ mode: 'register' } & Omit<RegisterRequest, 'timezone'>);

export function useAuthenticate() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ mode, ...credentials }: Credentials): Promise<User> => {
      await leaving;
      const timezone = browserTimezone();
      return mode === 'register'
        ? api.register({ ...(credentials as Omit<RegisterRequest, 'timezone'>), timezone })
        : api.login({ ...credentials, timezone });
    },
    onSuccess: (user) => client.setQueryData(meQuery.queryKey, user),
  });
}

/** Time for the page being left to start saving its game. */
const FAREWELL_MS = 50;
const LOGOUT_ATTEMPTS = 3;
const RETRY_DELAY_MS = 1000;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** The last logout. Logging in waits for it: arriving late, it would drop the new session. */
let leaving: Promise<void> = Promise.resolve();

/** Leaves right away and tells the server meanwhile, since it can take a while to wake up. */
export function useLogout(): () => void {
  const client = useQueryClient();
  return () => {
    client.setQueryData(meQuery.queryKey, null);
    leaving = leave(client);
  };
}

async function leave(client: QueryClient): Promise<void> {
  await wait(FAREWELL_MS);
  // Nothing from this player may be left for the next one.
  client.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== meQuery.queryKey[0] });
  for (let attempt = 1; attempt <= LOGOUT_ATTEMPTS; attempt++) {
    try {
      return await api.logout();
    } catch {
      await wait(RETRY_DELAY_MS * attempt);
    }
  }
  // The session is still open, so the page must not pretend otherwise.
  await client.invalidateQueries({ queryKey: meQuery.queryKey });
}
