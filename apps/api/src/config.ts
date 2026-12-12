import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_STUCK_THRESHOLD_DAYS } from '@vot/shared';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const apiRootDir = path.resolve(currentDir, '..');
const workspaceRootDir = path.resolve(apiRootDir, '../..');
const defaultDbPath = path.resolve(apiRootDir, 'data/vendor-tracker.db');

const rootEnvFile = path.join(workspaceRootDir, '.env');
if (typeof process.loadEnvFile === 'function' && fs.existsSync(rootEnvFile)) {
  process.loadEnvFile(rootEnvFile);
}

export interface AppConfig {
  readonly port: number;
  readonly dbPath: string;
  readonly stuckThresholdDays: number;
  readonly fixedNow?: string;
  readonly sessionCookieName: string;
}

function parsePositiveNumber(raw: string | undefined, fallback: number, label: string): number {
  if (!raw || raw.trim().length === 0) {
    return fallback;
  }
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`Invalid ${label}: "${raw}". Expected a positive number.`);
  }
  return parsed;
}

function resolveDbPath(rawDbPath: string | undefined): string {
  if (!rawDbPath || rawDbPath.trim().length === 0) {
    return defaultDbPath;
  }
  const trimmed = rawDbPath.trim();
  if (trimmed === ':memory:') {
    return ':memory:';
  }
  return path.isAbsolute(trimmed) ? trimmed : path.resolve(apiRootDir, trimmed);
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  return {
    port: Math.floor(parsePositiveNumber(env.PORT, 3001, 'PORT')),
    dbPath: resolveDbPath(env.DB_PATH),
    stuckThresholdDays: parsePositiveNumber(
      env.STUCK_THRESHOLD_DAYS,
      DEFAULT_STUCK_THRESHOLD_DAYS,
      'STUCK_THRESHOLD_DAYS',
    ),
    fixedNow: env.FIXED_NOW && env.FIXED_NOW.trim().length > 0 ? env.FIXED_NOW.trim() : undefined,
    sessionCookieName: 'vot_session',
  };
}
