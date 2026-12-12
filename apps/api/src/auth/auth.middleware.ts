import type { Request, RequestHandler } from 'express';
import type { CoordinatorDto } from '@vot/shared';
import { UnauthenticatedError } from '../core/errors.js';
import type { AuthService } from './auth.service.js';

declare module 'express-serve-static-core' {
  interface Request {
    coordinator?: CoordinatorDto;
  }
}

export function createAuthMiddleware(authService: AuthService, cookieName: string): RequestHandler {
  return (req, _res, next) => {
    try {
      const cookies = req.cookies as Record<string, string | undefined> | undefined;
      const sessionId = cookies?.[cookieName];
      req.coordinator = authService.getCoordinatorForSession(sessionId);
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function requireAuthenticatedCoordinator(req: Request): CoordinatorDto {
  if (!req.coordinator) {
    throw new UnauthenticatedError();
  }
  return req.coordinator;
}
