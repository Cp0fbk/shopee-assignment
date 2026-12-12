import type { ApiErrorCode } from '@vot/shared';

export class AppError extends Error {
  readonly code: ApiErrorCode;
  readonly statusCode: number;

  constructor(code: ApiErrorCode, statusCode: number, message: string) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    this.statusCode = statusCode;
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super('VALIDATION_ERROR', 400, message);
  }
}

export class UnauthenticatedError extends AppError {
  constructor(message = 'Authentication is required. Please sign in as a coordinator.') {
    super('UNAUTHENTICATED', 401, message);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string) {
    super('NOT_FOUND', 404, message);
  }
}

export class StaleVersionError extends AppError {
  constructor(
    message = 'This vendor was updated by another coordinator. Latest state loaded—please review and confirm again.',
  ) {
    super('STALE_VERSION', 409, message);
  }
}

export class InvalidTransitionError extends AppError {
  constructor(message: string) {
    super('INVALID_TRANSITION', 422, message);
  }
}
