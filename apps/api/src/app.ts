import type Database from 'better-sqlite3';
import cookieParser from 'cookie-parser';
import express, { type Express } from 'express';
import { DEFAULT_STUCK_THRESHOLD_DAYS } from '@vot/shared';
import { createAuthMiddleware } from './auth/auth.middleware.js';
import { createAuthRouter } from './auth/auth.routes.js';
import { AuthService } from './auth/auth.service.js';
import { InMemorySessionStore, type SessionStore } from './auth/session.store.js';
import { SqliteUserRepository } from './auth/user.repository.js';
import { SystemClock, type Clock } from './core/clock.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { SqliteHistoryRepository, type HistoryRepository } from './vendors/history.repository.js';
import { SqliteVendorRepository } from './vendors/vendor.repository.js';
import { createVendorRouter } from './vendors/vendor.routes.js';
import { VendorService } from './vendors/vendor.service.js';

export interface CreateAppOptions {
  readonly db: Database.Database;
  readonly clock?: Clock;
  readonly stuckThresholdDays?: number;
  readonly sessionCookieName?: string;
  readonly sessionStore?: SessionStore;
  readonly historyRepo?: HistoryRepository;
}

export function createApp(options: CreateAppOptions): Express {
  const clock = options.clock ?? new SystemClock();
  const stuckThresholdDays = options.stuckThresholdDays ?? DEFAULT_STUCK_THRESHOLD_DAYS;
  const sessionCookieName = options.sessionCookieName ?? 'vot_session';

  const userRepo = new SqliteUserRepository(options.db);
  const sessionStore = options.sessionStore ?? new InMemorySessionStore(clock);
  const vendorRepo = new SqliteVendorRepository(options.db);
  const historyRepo = options.historyRepo ?? new SqliteHistoryRepository(options.db);

  const authService = new AuthService(userRepo, sessionStore);
  const authMiddleware = createAuthMiddleware(authService, sessionCookieName);

  const vendorService = new VendorService({
    vendorRepo,
    historyRepo,
    clock,
    stuckThresholdDays,
    runInTransaction: <T>(work: () => T): T => options.db.transaction(work).immediate(),
  });

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '32kb' }));
  app.use(cookieParser());

  app.use('/api/auth', createAuthRouter(authService, authMiddleware, sessionCookieName));
  app.use('/api/vendors', createVendorRouter(vendorService, authMiddleware));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
