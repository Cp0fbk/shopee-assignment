import type { ErrorRequestHandler, RequestHandler } from 'express';
import type { ApiErrorResponseDto } from '@vot/shared';
import { AppError, NotFoundError } from '../core/errors.js';

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new NotFoundError(`Route not found: ${req.method} ${req.originalUrl}`));
};

function isJsonSyntaxError(err: unknown): boolean {
  if (!(err instanceof SyntaxError)) {
    return false;
  }
  const candidate = err as unknown as Record<string, unknown>;
  return candidate.status === 400 && 'body' in candidate;
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    const body: ApiErrorResponseDto = {
      error: {
        code: err.code,
        message: err.message,
      },
    };
    res.status(err.statusCode).json(body);
    return;
  }

  if (isJsonSyntaxError(err)) {
    const body: ApiErrorResponseDto = {
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Malformed JSON request body.',
      },
    };
    res.status(400).json(body);
    return;
  }

  if (process.env.NODE_ENV !== 'test') {
    console.error('[API Unexpected Error]', err);
  }

  const body: ApiErrorResponseDto = {
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected internal error occurred.',
    },
  };
  res.status(500).json(body);
};
