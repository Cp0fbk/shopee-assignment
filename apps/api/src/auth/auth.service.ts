import type { CoordinatorDto } from '@vot/shared';
import { UnauthenticatedError } from '../core/errors.js';
import type { SessionStore } from './session.store.js';
import type { SqliteUserRepository } from './user.repository.js';

export interface LoginResult {
  readonly sessionId: string;
  readonly coordinator: CoordinatorDto;
}

export class AuthService {
  private readonly userRepo: SqliteUserRepository;
  private readonly sessionStore: SessionStore;

  constructor(userRepo: SqliteUserRepository, sessionStore: SessionStore) {
    this.userRepo = userRepo;
    this.sessionStore = sessionStore;
  }

  listCoordinators(): CoordinatorDto[] {
    return this.userRepo.listAll();
  }

  login(username: string): LoginResult {
    const coordinator = this.userRepo.findByUsername(username.trim());
    if (!coordinator) {
      throw new UnauthenticatedError(`Unknown coordinator account "${username}".`);
    }
    const sessionId = this.sessionStore.createSession(coordinator.id);
    return { sessionId, coordinator };
  }

  getCoordinatorForSession(sessionId: string | undefined): CoordinatorDto {
    if (!sessionId || sessionId.trim().length === 0) {
      throw new UnauthenticatedError();
    }
    const userId = this.sessionStore.getUserId(sessionId);
    if (!userId) {
      throw new UnauthenticatedError('Your session has expired. Please sign in again.');
    }
    const coordinator = this.userRepo.findById(userId);
    if (!coordinator) {
      this.sessionStore.deleteSession(sessionId);
      throw new UnauthenticatedError();
    }
    return coordinator;
  }

  logout(sessionId: string | undefined): void {
    if (sessionId && sessionId.trim().length > 0) {
      this.sessionStore.deleteSession(sessionId);
    }
  }
}
