import { describe, expect, it } from 'vitest';
import {
  STAGES,
  getAllowedTransitions,
  getStageIndex,
  isStage,
  validateTransition,
  type Stage,
} from '../src/index.js';

describe('stage workflow domain rules', () => {
  it('recognizes valid stages and rejects unknown values', () => {
    for (const stage of STAGES) {
      expect(isStage(stage)).toBe(true);
    }
    expect(isStage('PENDING')).toBe(false);
    expect(isStage('')).toBe(false);
    expect(isStage(null)).toBe(false);
  });

  it('exposes exact allowed transitions for first, middle, and terminal stages', () => {
    expect(getAllowedTransitions('CONTRACT_SENT')).toEqual([
      { to: 'CONTRACT_SIGNED', kind: 'ADVANCE', requiresNote: false },
    ]);

    expect(getAllowedTransitions('KYC_DOCS_RECEIVED')).toEqual([
      { to: 'KYC_VERIFIED', kind: 'ADVANCE', requiresNote: false },
      { to: 'CONTRACT_SIGNED', kind: 'ROLLBACK', requiresNote: true },
    ]);

    expect(getAllowedTransitions('ACTIVE')).toEqual([
      { to: 'KYC_VERIFIED', kind: 'ROLLBACK', requiresNote: true },
    ]);
  });

  const allStagePairs: Array<{ from: Stage; to: Stage; delta: number }> = [];
  for (const from of STAGES) {
    for (const to of STAGES) {
      allStagePairs.push({
        from,
        to,
        delta: getStageIndex(to) - getStageIndex(from),
      });
    }
  }

  describe.each(allStagePairs)('transition $from -> $to (delta $delta)', ({ from, to, delta }) => {
    if (delta === 0) {
      it('rejects same-stage transition', () => {
        const result = validateTransition(from, to, 'Any note');
        expect(result).toEqual({
          ok: false,
          code: 'SAME_STAGE',
          message: expect.any(String),
        });
      });
    } else if (delta === 1) {
      it('allows forward +1 advance with or without a note', () => {
        expect(validateTransition(from, to)).toEqual({
          ok: true,
          kind: 'ADVANCE',
          normalizedNote: null,
        });

        expect(validateTransition(from, to, '  Verified via Slack  ')).toEqual({
          ok: true,
          kind: 'ADVANCE',
          normalizedNote: 'Verified via Slack',
        });
      });
    } else if (delta === -1) {
      it('requires a non-empty reason note on -1 rollback and trims whitespace', () => {
        expect(validateTransition(from, to)).toEqual({
          ok: false,
          code: 'NOTE_REQUIRED',
          message: expect.any(String),
        });

        expect(validateTransition(from, to, '   ')).toEqual({
          ok: false,
          code: 'NOTE_REQUIRED',
          message: expect.any(String),
        });

        expect(validateTransition(from, to, '  Moved in error, reverting  ')).toEqual({
          ok: true,
          kind: 'ROLLBACK',
          normalizedNote: 'Moved in error, reverting',
        });
      });
    } else {
      it('rejects multi-step stage skipping or jumping', () => {
        const result = validateTransition(from, to, 'Trying to skip');
        expect(result).toEqual({
          ok: false,
          code: 'INVALID_TRANSITION',
          message: expect.any(String),
        });
      });
    }
  });
});
