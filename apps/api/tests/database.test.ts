import { describe, expect, it } from 'vitest';
import { FixedClock } from '../src/core/clock.js';
import { createDatabase } from '../src/database/connection.js';
import { seedDatabaseIfEmpty } from '../src/database/seed.js';

describe('SQLite schema & deterministic seeding', () => {
  it('seeds coordinators, vendors, and import audit markers idempotently', () => {
    const db = createDatabase(':memory:');
    const clock = new FixedClock('2026-12-12T10:00:00.000Z');

    expect(seedDatabaseIfEmpty(db, clock)).toBe(true);
    expect(seedDatabaseIfEmpty(db, clock)).toBe(false);

    const userCount = (db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number })
      .count;
    const vendorCount = (
      db.prepare('SELECT COUNT(*) AS count FROM vendors').get() as { count: number }
    ).count;
    const historyCount = (
      db.prepare('SELECT COUNT(*) AS count FROM vendor_stage_history').get() as { count: number }
    ).count;

    expect(userCount).toBe(3);
    expect(vendorCount).toBe(8);
    expect(historyCount).toBe(8);

    const importRows = db
      .prepare(
        'SELECT previous_stage, changed_by FROM vendor_stage_history WHERE previous_stage IS NOT NULL OR changed_by IS NOT NULL',
      )
      .all();
    expect(importRows).toHaveLength(0);

    db.close();
  });

  it('enforces stage CHECK constraints and audit attribution invariants in SQLite', () => {
    const db = createDatabase(':memory:');
    const clock = new FixedClock('2026-12-12T10:00:00.000Z');
    seedDatabaseIfEmpty(db, clock);

    expect(() =>
      db.prepare("UPDATE vendors SET stage = 'INVALID_STAGE' WHERE id = 'vendor-a'").run(),
    ).toThrow();

    expect(() =>
      db
        .prepare(
          `INSERT INTO vendor_stage_history (vendor_id, previous_stage, new_stage, changed_by, changed_at)
           VALUES ('vendor-f', 'CONTRACT_SENT', 'CONTRACT_SIGNED', NULL, '2026-12-12T10:05:00.000Z')`,
        )
        .run(),
    ).toThrow();

    db.close();
  });
});
