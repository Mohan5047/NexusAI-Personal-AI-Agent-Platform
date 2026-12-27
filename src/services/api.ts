const TOKEN_STORAGE_KEY = 'nexusai.auth.token';

export const API_BASE_URL = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  'http://localhost:8000/api/v1'
).replace(/\/$/, '');

export class ApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
  }
}

export function getStoredToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access errors
  }
}

let onUnauthorizedHandler: (() => void) | null = null;

export function registerUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorizedHandler = handler;
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  timeoutMs?: number;
  skipAuth?: boolean;
}

/**
 * Centralized typed Fetch API wrapper for the NexusAI FastAPI backend.
 * Automatically attaches JWT Bearer authentication headers when logged in.
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, timeoutMs = 10000, headers, skipAuth = false, ...rest } = options;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${API_BASE_URL}${normalizedPath}`;
  const token = skipAuth ? null : getStoredToken();

  try {
    const response = await fetch(url, {
      ...rest,
      signal: controller.signal,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      let detail = `Request failed (${response.status})`;
      try {
        const json = (await response.json()) as {
          detail?: string | Array<{ msg?: string; loc?: string[] }>;
        };
        if (typeof json?.detail === 'string') {
          detail = json.detail;
        } else if (Array.isArray(json?.detail) && json.detail.length > 0) {
          detail = json.detail
            .map((item) => item.msg || 'Invalid input')
            .join('. ');
        }
      } catch {
        // Retain generic HTTP error message
      }

      if (response.status === 401 && !skipAuth && onUnauthorizedHandler) {
        onUnauthorizedHandler();
      }
      throw new ApiError(response.status, detail);
    }

    if (response.status === 204) {
      return undefined as T;
    }
    return (await response.json()) as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError(408, 'Request timed out. Please check if the backend server is running.');
    }
    throw new ApiError(
      0,
      'Cannot reach the NexusAI API server. Ensure FastAPI is running on ' + API_BASE_URL
    );
  } finally {
    window.clearTimeout(timer);
  }
}

export interface ApiHealthResponse {
  status: string;
  app: string;
  version: string;
  environment: string;
  database: string;
  database_status: string;
  ai_mode: string;
  ai_provider?: string;
  ai_model?: string | null;
  search_configured?: boolean;
}

export function checkApiHealth(): Promise<ApiHealthResponse> {
  return apiRequest<ApiHealthResponse>('/health', { skipAuth: true, timeoutMs: 4000 });
}
