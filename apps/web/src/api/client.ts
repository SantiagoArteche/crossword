import type {
  ApiError,
  CheckResponse,
  CreateGameRequest,
  DailyGameRequest,
  ErrorCode,
  Game,
  GameSummary,
  HintRequest,
  LoginRequest,
  RegisterRequest,
  SaveGameRequest,
  Stats,
  UpdateUserRequest,
  User,
} from '@tintas/contracts';

export class RequestError extends Error {
  constructor(readonly code: ErrorCode | 'NETWORK') {
    super(code);
  }
}

/** The code of a failed request; anything unexpected counts as an internal error. */
export const errorCode = (error: unknown) =>
  error instanceof RequestError ? error.code : 'INTERNAL';

/** Requests that change something and have not finished yet. */
const writes = new Set<Promise<unknown>>();

function request<T>(method: string, path: string, body?: object): Promise<T> {
  const result = send<T>(method, path, body);
  if (method !== 'GET') {
    writes.add(result);
    const forget = () => writes.delete(result);
    result.then(forget, forget);
  }
  return result;
}

async function send<T>(method: string, path: string, body?: object): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      // Lets the last save or the logout finish even if the player closes the tab.
      keepalive: method !== 'GET',
      ...(body && {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    });
  } catch {
    throw new RequestError('NETWORK');
  }
  if (!response.ok) {
    const error = (await response.json().catch(() => null)) as ApiError | null;
    throw new RequestError(error?.code ?? 'INTERNAL');
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}

export const api = {
  me: () => request<User>('GET', '/auth/me'),
  login: (body: LoginRequest) => request<User>('POST', '/auth/login', body),
  register: (body: RegisterRequest) => request<User>('POST', '/auth/register', body),
  /** Goes after whatever is being saved, which needs the session. */
  logout: async () => {
    await Promise.allSettled(writes);
    await request<void>('POST', '/auth/logout');
  },
  updateUser: (body: UpdateUserRequest) => request<User>('PATCH', '/auth/me', body),

  games: () => request<GameSummary[]>('GET', '/games'),
  game: (id: string) => request<Game>('GET', `/games/${id}`),
  createGame: (body: CreateGameRequest) => request<Game>('POST', '/games', body),
  openDaily: (body: DailyGameRequest) => request<Game>('POST', '/games/daily', body),
  saveGame: (id: string, body: SaveGameRequest) =>
    request<Game>('PUT', `/games/${id}/letters`, body),
  checkGame: (id: string, body: SaveGameRequest) =>
    request<CheckResponse>('POST', `/games/${id}/check`, body),
  hint: (id: string, body: HintRequest) => request<Game>('POST', `/games/${id}/hint`, body),

  stats: () => request<Stats>('GET', '/stats'),
};
