import { STAGES, STAGE_LABELS, type Stage } from './stages.js';

export type TransitionKind = 'ADVANCE' | 'ROLLBACK';

export interface AllowedTransition {
  readonly to: Stage;
  readonly kind: TransitionKind;
  readonly requiresNote: boolean;
}

export type TransitionValidationErrorCode = 'SAME_STAGE' | 'INVALID_TRANSITION' | 'NOTE_REQUIRED';

export type TransitionValidationResult =
  | {
      readonly ok: true;
      readonly kind: TransitionKind;
      readonly normalizedNote: string | null;
    }
  | {
      readonly ok: false;
      readonly code: TransitionValidationErrorCode;
      readonly message: string;
    };

function buildTransitionTable(): Readonly<Record<Stage, readonly AllowedTransition[]>> {
  const entries = STAGES.map((stage, index): [Stage, readonly AllowedTransition[]] => {
    const allowed: AllowedTransition[] = [];
    const nextStage = STAGES[index + 1];
    if (nextStage !== undefined) {
      allowed.push({
        to: nextStage,
        kind: 'ADVANCE',
        requiresNote: false,
      });
    }
    const previousStage = STAGES[index - 1];
    if (previousStage !== undefined) {
      allowed.push({
        to: previousStage,
        kind: 'ROLLBACK',
        requiresNote: true,
      });
    }
    return [stage, Object.freeze(allowed)];
  });

  return Object.freeze(Object.fromEntries(entries) as Record<Stage, readonly AllowedTransition[]>);
}

export const TRANSITION_TABLE = buildTransitionTable();

export function getAllowedTransitions(from: Stage): readonly AllowedTransition[] {
  return TRANSITION_TABLE[from];
}

export function validateTransition(
  from: Stage,
  to: Stage,
  note?: string | null,
): TransitionValidationResult {
  if (from === to) {
    return {
      ok: false,
      code: 'SAME_STAGE',
      message: `Vendor is already in "${STAGE_LABELS[from]}".`,
    };
  }

  const rule = getAllowedTransitions(from).find((candidate) => candidate.to === to);
  if (!rule) {
    return {
      ok: false,
      code: 'INVALID_TRANSITION',
      message: `Cannot move directly from "${STAGE_LABELS[from]}" to "${STAGE_LABELS[to]}". Stages must progress sequentially.`,
    };
  }

  const trimmedNote = typeof note === 'string' && note.trim().length > 0 ? note.trim() : null;
  if (rule.requiresNote && trimmedNote === null) {
    return {
      ok: false,
      code: 'NOTE_REQUIRED',
      message: `A reason note is required when rolling back from "${STAGE_LABELS[from]}" to "${STAGE_LABELS[to]}".`,
    };
  }

  return {
    ok: true,
    kind: rule.kind,
    normalizedNote: trimmedNote,
  };
}
