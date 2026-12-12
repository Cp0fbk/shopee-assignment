import { describe, expect, it } from 'vitest';
import { getAllowedTransitions } from '@vot/shared';
import {
  EXTERNAL_CONFLICT_NOTICE,
  applyStaleVersionError,
  getInitialTargetStage,
  isModalAwaitingConflictRefresh,
  reconcileExternalVersionAdvance,
} from '../src/features/vendors/stage-modal-state';

describe('UpdateStageModal conflict & target-selection state', () => {
  it('pre-selects the +1 ADVANCE stage for in-progress vendors but never pre-selects ROLLBACK on ACTIVE', () => {
    expect(getInitialTargetStage(getAllowedTransitions('CONTRACT_SENT'))).toBe('CONTRACT_SIGNED');
    expect(getInitialTargetStage(getAllowedTransitions('KYC_DOCS_RECEIVED'))).toBe('KYC_VERIFIED');
    expect(getInitialTargetStage(getAllowedTransitions('ACTIVE'))).toBe('');
  });

  it('clears target selection and blocks stale resubmission immediately upon 409 STALE_VERSION', () => {
    const after409 = applyStaleVersionError(1, 'Stale version conflict from server');
    expect(after409).toEqual({
      selectedStage: '',
      staleConflictNotice: 'Stale version conflict from server',
      conflictOnVersion: 1,
    });

    // Even if background refetch has not flipped isRefreshing yet, version 1 remains blocked
    expect(
      isModalAwaitingConflictRefresh({
        currentVersion: 1,
        conflictOnVersion: after409.conflictOnVersion,
        staleConflictNotice: after409.staleConflictNotice,
        isRefreshing: false,
      }),
    ).toBe(true);
  });

  it('unlocks after refreshed version arrives while keeping selectedStage empty so coordinator must re-confirm', () => {
    const reconciled = reconcileExternalVersionAdvance('Stale version conflict from server');
    expect(reconciled).toEqual({
      selectedStage: '',
      staleConflictNotice: 'Stale version conflict from server',
      conflictOnVersion: null,
    });

    expect(
      isModalAwaitingConflictRefresh({
        currentVersion: 2,
        conflictOnVersion: reconciled.conflictOnVersion,
        staleConflictNotice: reconciled.staleConflictNotice,
        isRefreshing: false,
      }),
    ).toBe(false);
  });

  it('surfaces a conflict notice and clears selection if version advances externally without prior 409', () => {
    const reconciled = reconcileExternalVersionAdvance(null);
    expect(reconciled).toEqual({
      selectedStage: '',
      staleConflictNotice: EXTERNAL_CONFLICT_NOTICE,
      conflictOnVersion: null,
    });
  });
});
