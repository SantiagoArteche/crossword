import { QueryClient, queryOptions } from '@tanstack/react-query';
import { api, errorCode, RequestError } from './client';

/** `null` means there is no session. */
export const meQuery = queryOptions({
  queryKey: ['me'],
  queryFn: () =>
    api.me().catch((error: unknown) => {
      if (errorCode(error) === 'UNAUTHENTICATED') return null;
      throw error;
    }),
  staleTime: Infinity,
});

export const gamesQuery = queryOptions({ queryKey: ['games'], queryFn: api.games });

/** Fetched once per visit: from then on the page holds the state of the game. */
export const gameQuery = (id: string) =>
  queryOptions({
    queryKey: ['games', id],
    queryFn: () => api.game(id),
    staleTime: Infinity,
    gcTime: 0,
  });

export const statsQuery = queryOptions({ queryKey: ['stats'], queryFn: api.stats });

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: (failures, error) => {
          const isClientError =
            error instanceof RequestError && !['NETWORK', 'INTERNAL'].includes(error.code);
          return !isClientError && failures < 2;
        },
      },
    },
  });
}
