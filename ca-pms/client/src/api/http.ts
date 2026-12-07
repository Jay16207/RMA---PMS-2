export class ApiRequestError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
    Object.setPrototypeOf(this, ApiRequestError.prototype);
  }
}

interface ApiSuccessEnvelope<T> {
  success: true;
  data: T;
}

interface ApiErrorEnvelope {
  success: false;
  error: {
    code: string;
    message: string;
  };
}

let unauthorizedHandler: (() => void) | null = null;
let refreshPromise: Promise<boolean> | null = null;

export function registerUnauthorizedHandler(handler: () => void): void {
  unauthorizedHandler = handler;
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

function resolveApiUrl(path: string): string {
  return /^https?:\/\//i.test(path) ? path : `${API_BASE}${path}`;
}

async function attemptSilentRefresh(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = fetch(resolveApiUrl('/api/v1/auth/refresh'), {
      method: 'POST',
      credentials: 'include',
    })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { skipAuthRefresh?: boolean } = {},
): Promise<T> {
  const { skipAuthRefresh, headers, ...rest } = options;

  const mergedHeaders: HeadersInit = {
    ...(rest.body ? { 'Content-Type': 'application/json' } : {}),
    ...headers,
  };

  const response = await fetch(resolveApiUrl(path), {
    ...rest,
    headers: mergedHeaders,
    credentials: 'include',
  });

  if (
    response.status === 401 &&
    !skipAuthRefresh &&
    !path.startsWith('/api/v1/auth/login') &&
    !path.startsWith('/api/v1/auth/refresh')
  ) {
    const refreshed = await attemptSilentRefresh();
    if (refreshed) {
      return apiRequest<T>(path, { ...options, skipAuthRefresh: true });
    }
    if (unauthorizedHandler) {
      unauthorizedHandler();
    }
  }

  let parsed: ApiSuccessEnvelope<T> | ApiErrorEnvelope | null = null;
  try {
    parsed = (await response.json()) as ApiSuccessEnvelope<T> | ApiErrorEnvelope;
  } catch {
    throw new ApiRequestError(
      response.status,
      'INVALID_RESPONSE',
      'Server returned an unreadable response',
    );
  }

  if (!response.ok || !parsed || !parsed.success) {
    const errCode = parsed && !parsed.success ? parsed.error.code : 'REQUEST_FAILED';
    const errMsg =
      parsed && !parsed.success ? parsed.error.message : 'Request failed';
    throw new ApiRequestError(response.status, errCode, errMsg);
  }

  return parsed.data;
}

export const http = {
  get: <T>(path: string) => apiRequest<T>(path, { method: 'GET' }),
  post: <T>(path: string, body?: unknown) =>
    apiRequest<T>(path, {
      method: 'POST',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
  patch: <T>(path: string, body?: unknown) =>
    apiRequest<T>(path, {
      method: 'PATCH',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
  delete: <T>(path: string) => apiRequest<T>(path, { method: 'DELETE' }),
};
