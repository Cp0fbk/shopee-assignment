import { Router, type RequestHandler } from 'express';
import { loginRequestSchema, type LoginRequest } from '@vot/shared';
import { validateBody } from '../middleware/validate.js';
import { requireAuthenticatedCoordinator } from './auth.middleware.js';
import type { AuthService } from './auth.service.js';

const SESSION_COOKIE_MAX_AGE_MS = 8 * 60 * 60 * 1000;

export function createAuthRouter(
  authService: AuthService,
  authMiddleware: RequestHandler,
  cookieName: string,
): Router {
  const router = Router();

  router.get('/users', (_req, res) => {
    res.json({ coordinators: authService.listCoordinators() });
  });

  router.post('/login', validateBody(loginRequestSchema), (req, res) => {
    const cookies = req.cookies as Record<string, string | undefined> | undefined;
    authService.logout(cookies?.[cookieName]);

    const { username } = req.body as LoginRequest;
    const { sessionId, coordinator } = authService.login(username);

    res.cookie(cookieName, sessionId, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: SESSION_COOKIE_MAX_AGE_MS,
    });

    res.json({ coordinator });
  });

  router.post('/logout', (req, res) => {
    const cookies = req.cookies as Record<string, string | undefined> | undefined;
    authService.logout(cookies?.[cookieName]);
    res.clearCookie(cookieName, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
    });
    res.status(204).end();
  });

  router.get('/me', authMiddleware, (req, res) => {
    const coordinator = requireAuthenticatedCoordinator(req);
    res.json({ coordinator });
  });

  return router;
}
