import type {
  AuthCoordinatorResponseDto,
  CoordinatorDto,
  CoordinatorListResponseDto,
  LoginRequest,
} from '@vot/shared';
import { ApiClientError, apiRequest } from '../../lib/api-client';

export async function fetchSeededCoordinators(): Promise<CoordinatorDto[]> {
  const data = await apiRequest<CoordinatorListResponseDto>('/api/auth/users');
  return data.coordinators;
}

export async function fetchCurrentSession(): Promise<CoordinatorDto | null> {
  try {
    const data = await apiRequest<AuthCoordinatorResponseDto>('/api/auth/me');
    return data.coordinator;
  } catch (error) {
    if (error instanceof ApiClientError && error.status === 401) {
      return null;
    }
    throw error;
  }
}

export async function loginAsCoordinator(payload: LoginRequest): Promise<CoordinatorDto> {
  const data = await apiRequest<AuthCoordinatorResponseDto>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.coordinator;
}

export async function logoutSession(): Promise<void> {
  await apiRequest<void>('/api/auth/logout', {
    method: 'POST',
  });
}
