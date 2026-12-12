import crypto from 'node:crypto';
import type { Clock } from '../core/clock.js';

export interface SessionStore {
  createSession(userId: string): string;
  getUserId(sessionId: string): string | null;
  deleteSession(sessionId: string): void;
}

interface SessionRecord {
  readonly userId: string;
  readonly expiresAtMs: number;
}

const DEFAULT_SESSION_TTL_MS = 8 * 60 * 60 * 1000;

export class InMemorySessionStore implements SessionStore {
  private readonly sessions = new Map<string, SessionRecord>();
  private readonly clock: Clock;
  private readonly ttlMs: number;

  constructor(clock: Clock, ttlMs: number = DEFAULT_SESSION_TTL_MS) {
    this.clock = clock;
    this.ttlMs = ttlMs;
  }

  createSession(userId: string): string {
    const nowMs = this.clock.now().getTime();
    if (this.sessions.size > 100) {
      for (const [id, entry] of this.sessions) {
        if (nowMs > entry.expiresAtMs) {
          this.sessions.delete(id);
        }
      }
    }
    const sessionId = crypto.randomBytes(24).toString('hex');
    this.sessions.set(sessionId, {
      userId,
      expiresAtMs: nowMs + this.ttlMs,
    });
    return sessionId;
  }

  getUserId(sessionId: string): string | null {
    const record = this.sessions.get(sessionId);
    if (!record) {
      return null;
    }
    if (this.clock.now().getTime() > record.expiresAtMs) {
      this.sessions.delete(sessionId);
      return null;
    }
    return record.userId;
  }

  deleteSession(sessionId: string): void {
    this.sessions.delete(sessionId);
  }
}
