import type Database from 'better-sqlite3';
import { DAY_IN_MS, HOUR_IN_MS, type Stage } from '@vot/shared';
import type { Clock } from '../core/clock.js';

interface SeedCoordinator {
  readonly id: string;
  readonly username: string;
  readonly name: string;
}

interface SeedVendor {
  readonly id: string;
  readonly name: string;
  readonly region: string;
  readonly stage: Stage;
  readonly ageMs: number;
  readonly coordinatorId: string;
  readonly notes: string | null;
}

export const SEED_COORDINATORS: readonly SeedCoordinator[] = [
  { id: 'coord-linh', username: 'linh', name: 'Linh' },
  { id: 'coord-huy', username: 'huy', name: 'Huy' },
  { id: 'coord-mai', username: 'mai', name: 'Mai' },
];

const SEED_VENDORS: readonly SeedVendor[] = [
  {
    id: 'vendor-a',
    name: 'Company A',
    region: 'HCMC',
    stage: 'ACTIVE',
    ageMs: 40 * DAY_IN_MS,
    coordinatorId: 'coord-linh',
    notes: null,
  },
  {
    id: 'vendor-b',
    name: 'Company B',
    region: 'Can Tho',
    stage: 'KYC_DOCS_RECEIVED',
    ageMs: 15 * DAY_IN_MS + 4 * HOUR_IN_MS,
    coordinatorId: 'coord-huy',
    notes: 'Waiting on business license re-upload',
  },
  {
    id: 'vendor-c',
    name: 'Company C',
    region: 'Hanoi',
    stage: 'CONTRACT_SIGNED',
    ageMs: 5 * DAY_IN_MS,
    coordinatorId: 'coord-linh',
    notes: null,
  },
  {
    id: 'vendor-d',
    name: 'Company D',
    region: 'HCMC',
    stage: 'KYC_VERIFIED',
    ageMs: 3 * DAY_IN_MS,
    coordinatorId: 'coord-mai',
    notes: 'Ready for final activation step',
  },
  {
    id: 'vendor-e',
    name: 'Company E',
    region: 'Da Nang',
    stage: 'KYC_DOCS_RECEIVED',
    ageMs: 12 * DAY_IN_MS + 2 * HOUR_IN_MS,
    coordinatorId: 'coord-huy',
    notes: null,
  },
  {
    id: 'vendor-f',
    name: 'Company F',
    region: 'HCMC',
    stage: 'CONTRACT_SENT',
    ageMs: 2 * DAY_IN_MS,
    coordinatorId: 'coord-mai',
    notes: null,
  },
  {
    id: 'vendor-g',
    name: 'Company G',
    region: 'Hanoi',
    stage: 'CONTRACT_SENT',
    ageMs: 6 * DAY_IN_MS + 18 * HOUR_IN_MS,
    coordinatorId: 'coord-linh',
    notes: 'Approaching 7-day follow-up threshold',
  },
  {
    id: 'vendor-h',
    name: 'Company H',
    region: 'Da Nang',
    stage: 'CONTRACT_SIGNED',
    ageMs: 9 * DAY_IN_MS + 6 * HOUR_IN_MS,
    coordinatorId: 'coord-mai',
    notes: 'Followed up twice on KYC document pack',
  },
];

/**
 * Populates coordinators, representative vendors, and initial spreadsheet-import
 * audit markers only when the database is empty. Existing persisted data is untouched.
 */
export function seedDatabaseIfEmpty(db: Database.Database, clock: Clock): boolean {
  const row = db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number };
  if (row.count > 0) {
    return false;
  }

  const nowMs = clock.now().getTime();

  const insertUser = db.prepare('INSERT INTO users (id, username, name) VALUES (?, ?, ?)');
  const insertVendor = db.prepare(
    `INSERT INTO vendors (id, name, region, stage, stage_entered_at, coordinator_id, notes, version)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
  );
  const insertImportHistory = db.prepare(
    `INSERT INTO vendor_stage_history (vendor_id, previous_stage, new_stage, changed_by, note, changed_at)
     VALUES (?, NULL, ?, NULL, ?, ?)`,
  );

  const runSeed = db.transaction(() => {
    for (const coordinator of SEED_COORDINATORS) {
      insertUser.run(coordinator.id, coordinator.username, coordinator.name);
    }

    for (const vendor of SEED_VENDORS) {
      const enteredAtIso = new Date(nowMs - vendor.ageMs).toISOString();
      insertVendor.run(
        vendor.id,
        vendor.name,
        vendor.region,
        vendor.stage,
        enteredAtIso,
        vendor.coordinatorId,
        vendor.notes,
      );
      const importNote = vendor.notes
        ? `Imported from onboarding spreadsheet — ${vendor.notes}`
        : 'Imported from onboarding spreadsheet';
      insertImportHistory.run(vendor.id, vendor.stage, importNote, enteredAtIso);
    }
  });

  runSeed();
  return true;
}
