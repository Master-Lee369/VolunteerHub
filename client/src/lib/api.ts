/**
 * Minimal REST API helper for VolunteerHub.
 * Attaches the Authorization: Bearer <token> header when provided by AuthContext
 * (kept in React memory only, never persisted to localStorage or sessionStorage).
 */
export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  token?: string | null;
  body?: unknown;
}

export const UNAUTHORIZED_EVENT = 'vh:unauthorized';

const SKIP_GLOBAL_401_PATHS = ['/api/auth/login', '/api/auth/register', '/api/settings/account'];

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const {token, body, headers: customHeaders, ...rest} = options;

  const headers = new Headers(customHeaders);
  if (body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(path, {
    ...rest,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const contentType = response.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const payload = isJson ? await response.json() : null;

  if (!response.ok) {
    const message =
      payload && typeof payload === 'object' && 'message' in payload && typeof payload.message === 'string'
        ? payload.message
        : `Request failed (${response.status})`;

    const shouldBroadcast401 =
      response.status === 401 &&
      Boolean(token) &&
      !SKIP_GLOBAL_401_PATHS.some((skipPath) => path.startsWith(skipPath));

    if (shouldBroadcast401 && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT, {detail: {message}}));
    }

    throw new ApiError(message, response.status);
  }

  return payload as T;
}
