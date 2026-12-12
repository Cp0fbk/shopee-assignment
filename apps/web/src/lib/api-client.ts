import type { ApiErrorCode, ApiErrorResponseDto } from '@vot/shared';

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;

  constructor(status: number, code: ApiErrorCode, message: string) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
  }
}

function isApiErrorPayload(payload: unknown): payload is ApiErrorResponseDto {
  if (!payload || typeof payload !== 'object') {
    return false;
  }
  const errorField = (payload as { error?: unknown }).error;
  return (
    Boolean(errorField) &&
    typeof errorField === 'object' &&
    typeof (errorField as { code?: unknown }).code === 'string' &&
    typeof (errorField as { message?: unknown }).message === 'string'
  );
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(path, {
    ...init,
    headers,
    credentials: 'include',
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get('content-type') ?? '';
  const isJson = contentType.includes('application/json');
  const payload: unknown = isJson ? await response.json() : null;

  if (!response.ok) {
    if (isApiErrorPayload(payload)) {
      throw new ApiClientError(response.status, payload.error.code, payload.error.message);
    }
    throw new ApiClientError(
      response.status,
      'INTERNAL_ERROR',
      `Request failed with status ${response.status}`,
    );
  }

  return payload as T;
}
