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

async function request<T>(method: string, path: string, body?: object): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      ...(body && {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        // Lets the last save finish even if the player closes the tab.
        keepalive: true,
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
  logout: () => request<void>('POST', '/auth/logout'),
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
