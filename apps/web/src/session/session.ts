import type { LoginRequest, RegisterRequest, User } from '@tintas/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import { meQuery } from '../api/queries';

export const browserTimezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export type Credentials =
  | ({ mode: 'login' } & Omit<LoginRequest, 'timezone'>)
  | ({ mode: 'register' } & Omit<RegisterRequest, 'timezone'>);

export function useAuthenticate() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ mode, ...credentials }: Credentials): Promise<User> => {
      const timezone = browserTimezone();
      return mode === 'register'
        ? api.register({ ...(credentials as Omit<RegisterRequest, 'timezone'>), timezone })
        : api.login({ ...credentials, timezone });
    },
    onSuccess: (user) => client.setQueryData(meQuery.queryKey, user),
  });
}

export function useLogout() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: api.logout,
    onSuccess: () => {
      // Nothing from this player may be left for the next one.
      client.clear();
      client.setQueryData(meQuery.queryKey, null);
    },
  });
}
