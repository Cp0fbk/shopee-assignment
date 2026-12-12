import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type Database from 'better-sqlite3';
import type { Express } from 'express';
import {
  HOUR_IN_MS,
  type ApiErrorResponseDto,
  type CoordinatorListResponseDto,
  type UpdateVendorStageResponseDto,
  type VendorHistoryResponseDto,
  type VendorListResponseDto,
} from '@vot/shared';
import { createApp } from '../src/app.js';
import { FixedClock } from '../src/core/clock.js';
import { createDatabase } from '../src/database/connection.js';
import { seedDatabaseIfEmpty } from '../src/database/seed.js';

describe('Vendor Onboarding Tracker REST API integration', () => {
  let db: Database.Database;
  let clock: FixedClock;
  let app: Express;

  beforeEach(() => {
    db = createDatabase(':memory:');
    clock = new FixedClock('2026-12-12T09:00:00.000Z');
    seedDatabaseIfEmpty(db, clock);
    app = createApp({ db, clock, stuckThresholdDays: 7 });
  });

  afterEach(() => {
    db.close();
  });

  it('blocks unauthenticated access to all vendor endpoints with 401', async () => {
    const listRes = await request(app).get('/api/vendors');
    expect(listRes.status).toBe(401);
    expect((listRes.body as ApiErrorResponseDto).error.code).toBe('UNAUTHENTICATED');

    const patchRes = await request(app)
      .patch('/api/vendors/vendor-f/stage')
      .send({ newStage: 'CONTRACT_SIGNED', expectedVersion: 1 });
    expect(patchRes.status).toBe(401);

    const historyRes = await request(app).get('/api/vendors/vendor-f/history');
    expect(historyRes.status).toBe(401);
  });

  it('supports coordinator login, /me lookup, and session invalidation on logout', async () => {
    const usersRes = await request(app).get('/api/auth/users');
    expect(usersRes.status).toBe(200);
    const { coordinators } = usersRes.body as CoordinatorListResponseDto;
    expect(coordinators.map((c) => c.username)).toEqual(['huy', 'linh', 'mai']);

    const badLogin = await request(app).post('/api/auth/login').send({ username: 'unknown' });
    expect(badLogin.status).toBe(401);

    const agent = request.agent(app);
    const loginRes = await agent.post('/api/auth/login').send({ username: 'linh' });
    expect(loginRes.status).toBe(200);
    expect(loginRes.headers['set-cookie']?.[0]).toContain('HttpOnly');

    const meRes = await agent.get('/api/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body).toEqual({
      coordinator: { id: 'coord-linh', username: 'linh', name: 'Linh' },
    });

    const logoutRes = await agent.post('/api/auth/logout');
    expect(logoutRes.status).toBe(204);

    const afterLogout = await agent.get('/api/auth/me');
    expect(afterLogout.status).toBe(401);
  });

  it('advances a vendor stage, ignores spoofed audit fields, and appends exact server audit history', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/login').send({ username: 'linh' });

    clock.set('2026-12-12T11:15:00.000Z');

    const patchRes = await agent.patch('/api/vendors/vendor-f/stage').send({
      newStage: 'CONTRACT_SIGNED',
      expectedVersion: 1,
      note: 'Signed agreement uploaded to drive',
      // Forged fields that the server must ignore:
      changedBy: 'coord-mai',
      previousStage: 'KYC_VERIFIED',
      changedAt: '1999-01-01T00:00:00.000Z',
    });

    expect(patchRes.status).toBe(200);
    const { vendor } = patchRes.body as UpdateVendorStageResponseDto;
    expect(vendor).toMatchObject({
      id: 'vendor-f',
      stage: 'CONTRACT_SIGNED',
      stageEnteredAt: '2026-12-12T11:15:00.000Z',
      daysInStage: 0,
      isStuck: false,
      version: 2,
    });

    const historyRes = await agent.get('/api/vendors/vendor-f/history');
    expect(historyRes.status).toBe(200);
    const history = historyRes.body as VendorHistoryResponseDto;
    expect(history.entries).toHaveLength(2);
    expect(history.entries[0]).toMatchObject({
      previousStage: 'CONTRACT_SENT',
      newStage: 'CONTRACT_SIGNED',
      changedBy: { id: 'coord-linh', username: 'linh', name: 'Linh' },
      note: 'Signed agreement uploaded to drive',
      changedAt: '2026-12-12T11:15:00.000Z',
      isInitialImport: false,
    });
    expect(history.entries[1]?.isInitialImport).toBe(true);
  });

  it('enforces reason note on -1 rollback (including from ACTIVE) and rejects stage skipping or no-op updates', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/login').send({ username: 'mai' });

    // 1. Same-stage update -> 422, no history mutation
    const sameStageRes = await agent.patch('/api/vendors/vendor-f/stage').send({
      newStage: 'CONTRACT_SENT',
      expectedVersion: 1,
    });
    expect(sameStageRes.status).toBe(422);
    expect((sameStageRes.body as ApiErrorResponseDto).error.code).toBe('INVALID_TRANSITION');

    // 2. Stage skip (CONTRACT_SENT -> KYC_DOCS_RECEIVED) -> 422, no history mutation
    const skipRes = await agent.patch('/api/vendors/vendor-f/stage').send({
      newStage: 'KYC_DOCS_RECEIVED',
      expectedVersion: 1,
    });
    expect(skipRes.status).toBe(422);

    const vendorFHistory = await agent.get('/api/vendors/vendor-f/history');
    expect((vendorFHistory.body as VendorHistoryResponseDto).entries).toHaveLength(1);

    // 3. Rollback without note -> 422
    const rollbackWithoutNote = await agent.patch('/api/vendors/vendor-a/stage').send({
      newStage: 'KYC_VERIFIED',
      expectedVersion: 1,
    });
    expect(rollbackWithoutNote.status).toBe(422);

    // 4. Rollback from ACTIVE with reason note -> 200
    const rollbackWithNote = await agent.patch('/api/vendors/vendor-a/stage').send({
      newStage: 'KYC_VERIFIED',
      expectedVersion: 1,
      note: 'Activated wrong merchant account ID; reverting for correction',
    });
    expect(rollbackWithNote.status).toBe(200);
    expect((rollbackWithNote.body as UpdateVendorStageResponseDto).vendor.stage).toBe(
      'KYC_VERIFIED',
    );
  });

  it('prevents lost updates with 409 STALE_VERSION when two coordinators edit concurrently', async () => {
    const linhSession = request.agent(app);
    const huySession = request.agent(app);

    await linhSession.post('/api/auth/login').send({ username: 'linh' });
    await huySession.post('/api/auth/login').send({ username: 'huy' });

    // Both coordinators view the vendor list at version 1
    const linhView = (await linhSession.get('/api/vendors')).body as VendorListResponseDto;
    const huyView = (await huySession.get('/api/vendors')).body as VendorListResponseDto;

    const targetFromLinh = linhView.vendors.find((v) => v.id === 'vendor-f');
    const targetFromHuy = huyView.vendors.find((v) => v.id === 'vendor-f');
    expect(targetFromLinh?.version).toBe(1);
    expect(targetFromHuy?.version).toBe(1);

    // Linh saves first -> 200 OK (version becomes 2)
    const firstSave = await linhSession.patch('/api/vendors/vendor-f/stage').send({
      newStage: 'CONTRACT_SIGNED',
      expectedVersion: 1,
    });
    expect(firstSave.status).toBe(200);

    // Huy submits using stale expectedVersion: 1 -> 409 Conflict
    const staleSave = await huySession.patch('/api/vendors/vendor-f/stage').send({
      newStage: 'CONTRACT_SIGNED',
      expectedVersion: 1,
    });
    expect(staleSave.status).toBe(409);
    expect((staleSave.body as ApiErrorResponseDto).error.code).toBe('STALE_VERSION');

    // Verify no duplicate audit record was created by the rejected stale update
    const historyAfterConflict = (await huySession.get('/api/vendors/vendor-f/history'))
      .body as VendorHistoryResponseDto;
    expect(historyAfterConflict.entries).toHaveLength(2);
    expect(historyAfterConflict.entries[0]?.changedBy?.username).toBe('linh');

    // Huy refreshes and confirms the next step using version 2 -> 200 OK (version becomes 3)
    const retrySave = await huySession.patch('/api/vendors/vendor-f/stage').send({
      newStage: 'KYC_DOCS_RECEIVED',
      expectedVersion: 2,
      note: 'Received license & ID PDFs via email',
    });
    expect(retrySave.status).toBe(200);
    expect((retrySave.body as UpdateVendorStageResponseDto).vendor.version).toBe(3);
  });

  it('returns clean 400 and 404 JSON error envelopes for invalid payloads and missing vendors', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/login').send({ username: 'linh' });

    const invalidStageRes = await agent.patch('/api/vendors/vendor-f/stage').send({
      newStage: 'UNKNOWN_STAGE',
      expectedVersion: 1,
    });
    expect(invalidStageRes.status).toBe(400);
    expect((invalidStageRes.body as ApiErrorResponseDto).error.code).toBe('VALIDATION_ERROR');

    const malformedJsonRes = await agent
      .patch('/api/vendors/vendor-f/stage')
      .set('Content-Type', 'application/json')
      .send('{"newStage": ');
    expect(malformedJsonRes.status).toBe(400);
    expect((malformedJsonRes.body as ApiErrorResponseDto).error.code).toBe('VALIDATION_ERROR');

    const missingVendorRes = await agent.patch('/api/vendors/does-not-exist/stage').send({
      newStage: 'CONTRACT_SIGNED',
      expectedVersion: 1,
    });
    expect(missingVendorRes.status).toBe(404);
    expect((missingVendorRes.body as ApiErrorResponseDto).error.code).toBe('NOT_FOUND');

    const missingHistoryRes = await agent.get('/api/vendors/does-not-exist/history');
    expect(missingHistoryRes.status).toBe(404);
  });

  it('expires coordinator sessions after the 8-hour session TTL', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/login').send({ username: 'linh' });

    expect((await agent.get('/api/auth/me')).status).toBe(200);

    clock.advanceByMs(8 * HOUR_IN_MS + 1);

    const expiredMe = await agent.get('/api/auth/me');
    expect(expiredMe.status).toBe(401);
    expect((expiredMe.body as ApiErrorResponseDto).error).toEqual({
      code: 'UNAUTHENTICATED',
      message: 'Your session has expired. Please sign in again.',
    });

    const expiredVendors = await agent.get('/api/vendors');
    expect(expiredVendors.status).toBe(401);
  });

  it('sorts GET /api/vendors by ops priority: stuck first, then in-progress by elapsed time, ACTIVE last', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/login').send({ username: 'linh' });

    const res = await agent.get('/api/vendors');
    expect(res.status).toBe(200);
    const { vendors } = res.body as VendorListResponseDto;

    expect(vendors.map((v) => v.id)).toEqual([
      // Stuck (> 7d) ordered by longest elapsed time first
      'vendor-b',
      'vendor-e',
      'vendor-h',
      // Non-stuck in-progress (stages 1-4) ordered by longest elapsed time first
      'vendor-g',
      'vendor-c',
      'vendor-d',
      'vendor-f',
      // Completed ACTIVE stage last regardless of 40d age
      'vendor-a',
    ]);
  });
});
