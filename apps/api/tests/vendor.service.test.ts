import { describe, expect, it } from 'vitest';
import { DAY_IN_MS } from '@vot/shared';
import { FixedClock } from '../src/core/clock.js';
import { createDatabase } from '../src/database/connection.js';
import { seedDatabaseIfEmpty } from '../src/database/seed.js';
import {
  SqliteHistoryRepository,
  type AppendHistoryParams,
  type HistoryRecord,
  type HistoryRepository,
} from '../src/vendors/history.repository.js';
import { SqliteVendorRepository } from '../src/vendors/vendor.repository.js';
import { VendorService } from '../src/vendors/vendor.service.js';

function createTestHarness(initialIso = '2026-12-12T10:00:00.000Z') {
  const db = createDatabase(':memory:');
  const clock = new FixedClock(initialIso);
  seedDatabaseIfEmpty(db, clock);

  const vendorRepo = new SqliteVendorRepository(db);
  const historyRepo = new SqliteHistoryRepository(db);

  const createService = (customHistoryRepo: HistoryRepository = historyRepo) =>
    new VendorService({
      vendorRepo,
      historyRepo: customHistoryRepo,
      clock,
      stuckThresholdDays: 7,
      runInTransaction: <T>(work: () => T): T => db.transaction(work)(),
    });

  return { db, clock, vendorRepo, historyRepo, createService };
}

describe('VendorService transactional integrity & stuck timer behavior', () => {
  it('resets stageEnteredAt, clears stuck status, bumps version, and records actor on transition', () => {
    const { db, clock, createService } = createTestHarness();
    const service = createService();

    const before = service.listVendors().vendors.find((v) => v.id === 'vendor-b');
    expect(before?.stage).toBe('KYC_DOCS_RECEIVED');
    expect(before?.isStuck).toBe(true);
    expect(before?.owner.username).toBe('huy');

    clock.set('2026-12-12T14:30:00.000Z');
    const updated = service.updateStage({
      vendorId: 'vendor-b',
      newStage: 'KYC_VERIFIED',
      expectedVersion: 1,
      note: 'Re-uploaded business license verified by Compliance',
      actor: { id: 'coord-linh', username: 'linh', name: 'Linh' },
    });

    expect(updated.stage).toBe('KYC_VERIFIED');
    expect(updated.stageEnteredAt).toBe('2026-12-12T14:30:00.000Z');
    expect(updated.daysInStage).toBe(0);
    expect(updated.isStuck).toBe(false);
    expect(updated.version).toBe(2);
    expect(updated.owner.username).toBe('huy');
    expect(updated.notes).toBe('Re-uploaded business license verified by Compliance');

    // Advancing vendor-d without a note clears its stale pre-activation note
    const activatedVendorD = service.updateStage({
      vendorId: 'vendor-d',
      newStage: 'ACTIVE',
      expectedVersion: 1,
      actor: { id: 'coord-mai', username: 'mai', name: 'Mai' },
    });
    expect(activatedVendorD.stage).toBe('ACTIVE');
    expect(activatedVendorD.notes).toBeNull();

    const history = service.getVendorHistory('vendor-b');
    expect(history.entries).toHaveLength(2);
    expect(history.entries[0]).toMatchObject({
      previousStage: 'KYC_DOCS_RECEIVED',
      newStage: 'KYC_VERIFIED',
      changedBy: { id: 'coord-linh', username: 'linh', name: 'Linh' },
      note: 'Re-uploaded business license verified by Compliance',
      changedAt: '2026-12-12T14:30:00.000Z',
      isInitialImport: false,
    });
    expect(history.entries[1]?.note).toContain('Waiting on business license re-upload');

    db.close();
  });

  it('preserves actual elapsed time in target stage and stuck SLA visibility when rolling back an accidental advance', () => {
    const { db, clock, createService } = createTestHarness('2026-12-12T10:00:00.000Z');
    const service = createService();

    const initialStuckVendor = service.listVendors().vendors.find((v) => v.id === 'vendor-b');
    expect(initialStuckVendor?.isStuck).toBe(true);
    const originalEnteredAtMs = new Date(initialStuckVendor!.stageEnteredAt).getTime();
    const advancedAtMs = new Date('2026-12-12T10:05:00.000Z').getTime();
    const actualElapsedBeforeAdvanceMs = advancedAtMs - originalEnteredAtMs;

    // Coordinator accidentally advances stuck vendor-b
    clock.set('2026-12-12T10:05:00.000Z');
    service.updateStage({
      vendorId: 'vendor-b',
      newStage: 'KYC_VERIFIED',
      expectedVersion: 1,
      actor: { id: 'coord-huy', username: 'huy', name: 'Huy' },
    });

    // Coordinator rolls back 2 minutes later with mandatory reason
    const rolledBackAtMs = new Date('2026-12-12T10:07:00.000Z').getTime();
    clock.set('2026-12-12T10:07:00.000Z');
    const rolledBack = service.updateStage({
      vendorId: 'vendor-b',
      newStage: 'KYC_DOCS_RECEIVED',
      expectedVersion: 2,
      note: 'Misclicked row while updating another vendor',
      actor: { id: 'coord-huy', username: 'huy', name: 'Huy' },
    });

    expect(rolledBack.stage).toBe('KYC_DOCS_RECEIVED');
    expect(rolledBack.elapsedMs).toBe(actualElapsedBeforeAdvanceMs);
    expect(rolledBack.stageEnteredAt).toBe(
      new Date(rolledBackAtMs - actualElapsedBeforeAdvanceMs).toISOString(),
    );
    expect(rolledBack.isStuck).toBe(true);
    expect(rolledBack.daysInStage).toBe(15);
    expect(rolledBack.notes).toBe('Misclicked row while updating another vendor');

    const history = service.getVendorHistory('vendor-b');
    expect(history.entries).toHaveLength(3);
    expect(history.entries[0]?.changedAt).toBe('2026-12-12T10:07:00.000Z');

    db.close();
  });

  it('does not falsely mark a vendor stuck by counting days spent in a later stage after rollback', () => {
    const { db, clock, createService } = createTestHarness('2026-12-12T10:00:00.000Z');
    const service = createService();

    // vendor-d starts at KYC_VERIFIED with 3 days elapsed
    service.updateStage({
      vendorId: 'vendor-d',
      newStage: 'ACTIVE',
      expectedVersion: 1,
      actor: { id: 'coord-mai', username: 'mai', name: 'Mai' },
    });

    // Spend 10 days operating in ACTIVE, then roll back to KYC_VERIFIED
    clock.advanceByMs(10 * DAY_IN_MS);
    const rolledBack = service.updateStage({
      vendorId: 'vendor-d',
      newStage: 'KYC_VERIFIED',
      expectedVersion: 2,
      note: 'Re-running merchant activation binding',
      actor: { id: 'coord-mai', username: 'mai', name: 'Mai' },
    });

    expect(rolledBack.stage).toBe('KYC_VERIFIED');
    expect(rolledBack.daysInStage).toBe(3);
    expect(rolledBack.isStuck).toBe(false);

    db.close();
  });

  it('preserves stuck SLA status when rolling back into a stage originally entered via rollback', () => {
    const { db, clock, createService } = createTestHarness('2026-12-12T10:00:00.000Z');
    const service = createService();

    // vendor-a starts seeded at ACTIVE (never had a forward entry into KYC_VERIFIED)
    const firstRollback = service.updateStage({
      vendorId: 'vendor-a',
      newStage: 'KYC_VERIFIED',
      expectedVersion: 1,
      note: 'Reverting activation to verify tax ID',
      actor: { id: 'coord-linh', username: 'linh', name: 'Linh' },
    });
    expect(firstRollback.daysInStage).toBe(0);
    expect(firstRollback.isStuck).toBe(false);

    // Remain in KYC_VERIFIED for 8 days -> vendor-a is now genuinely stuck
    clock.advanceByMs(8 * DAY_IN_MS);
    expect(service.listVendors().vendors.find((v) => v.id === 'vendor-a')?.isStuck).toBe(true);

    // Accidental advance to ACTIVE followed by rollback 1 minute later
    service.updateStage({
      vendorId: 'vendor-a',
      newStage: 'ACTIVE',
      expectedVersion: 2,
      actor: { id: 'coord-linh', username: 'linh', name: 'Linh' },
    });
    clock.advanceByMs(60_000);

    const secondRollback = service.updateStage({
      vendorId: 'vendor-a',
      newStage: 'KYC_VERIFIED',
      expectedVersion: 3,
      note: 'Accidental activation click before tax ID check finished',
      actor: { id: 'coord-linh', username: 'linh', name: 'Linh' },
    });

    expect(secondRollback.daysInStage).toBe(8);
    expect(secondRollback.isStuck).toBe(true);

    db.close();
  });

  it('rolls back the vendor stage mutation if audit history insertion fails', () => {
    const { db, vendorRepo, historyRepo, createService } = createTestHarness();

    const failingHistoryRepo: HistoryRepository = {
      listByVendorId(vendorId: string): HistoryRecord[] {
        return historyRepo.listByVendorId(vendorId);
      },
      append(_params: AppendHistoryParams): void {
        throw new Error('Simulated SQLite disk/constraint failure during audit insert');
      },
    };

    const service = createService(failingHistoryRepo);
    const snapshotBefore = vendorRepo.findById('vendor-b');
    expect(snapshotBefore?.stage).toBe('KYC_DOCS_RECEIVED');
    expect(snapshotBefore?.version).toBe(1);

    expect(() =>
      service.updateStage({
        vendorId: 'vendor-b',
        newStage: 'KYC_VERIFIED',
        expectedVersion: 1,
        actor: { id: 'coord-linh', username: 'linh', name: 'Linh' },
      }),
    ).toThrow('Simulated SQLite disk/constraint failure');

    const snapshotAfter = vendorRepo.findById('vendor-b');
    expect(snapshotAfter).toEqual(snapshotBefore);
    expect(historyRepo.listByVendorId('vendor-b')).toHaveLength(1);

    db.close();
  });

  it('evaluates exact 7-day boundary vs 7d + 1ms deterministically across listVendors', () => {
    const { db, clock, createService } = createTestHarness('2026-12-12T12:00:00.000Z');
    const service = createService();

    const exactSevenDaysAgoIso = new Date(clock.now().getTime() - 7 * DAY_IN_MS).toISOString();
    db.prepare('UPDATE vendors SET stage_entered_at = ? WHERE id = ?').run(
      exactSevenDaysAgoIso,
      'vendor-f',
    );

    const atExactBoundary = service.listVendors().vendors.find((v) => v.id === 'vendor-f');
    expect(atExactBoundary?.daysInStage).toBe(7);
    expect(atExactBoundary?.isStuck).toBe(false);

    clock.advanceByMs(1);

    const afterOneMillisecond = service.listVendors().vendors.find((v) => v.id === 'vendor-f');
    expect(afterOneMillisecond?.isStuck).toBe(true);

    const oldActiveVendor = service.listVendors().vendors.find((v) => v.id === 'vendor-a');
    expect(oldActiveVendor?.stage).toBe('ACTIVE');
    expect(oldActiveVendor?.daysInStage).toBeGreaterThan(30);
    expect(oldActiveVendor?.isStuck).toBe(false);

    db.close();
  });
});
