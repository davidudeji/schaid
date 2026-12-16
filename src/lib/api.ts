const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3001/api/v1';

export class ApiClientError extends Error {
  status: number;
  code: string;
  details: Array<{ field?: string; code: string; message: string }>;

  constructor(
    status: number,
    code: string,
    message: string,
    details: Array<{ field?: string; code: string; message: string }> = [],
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getStoredToken(): string | null {
  return localStorage.getItem('schaid_access_token');
}

export function setStoredTokens(accessToken: string, refreshToken?: string) {
  localStorage.setItem('schaid_access_token', accessToken);
  if (refreshToken) {
    localStorage.setItem('schaid_refresh_token', refreshToken);
  }
}

export function clearStoredTokens() {
  localStorage.removeItem('schaid_access_token');
  localStorage.removeItem('schaid_refresh_token');
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  const response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;

  if (!response.ok) {
    const err = data?.error;
    throw new ApiClientError(
      response.status,
      err?.code ?? 'API_ERROR',
      err?.message ?? 'Request failed.',
      err?.details ?? [],
    );
  }

  return data as T;
}
