import type { AllowedTransition, Stage } from '@vot/shared';

export const EXTERNAL_CONFLICT_NOTICE =
  'This vendor was updated by another coordinator. Latest state loaded—please select a target stage and confirm again.';

export interface StageModalConflictState {
  readonly selectedStage: Stage | '';
  readonly staleConflictNotice: string | null;
  readonly conflictOnVersion: number | null;
}

export function getInitialTargetStage(
  allowedTransitions: readonly AllowedTransition[],
): Stage | '' {
  return allowedTransitions.find((t) => t.kind === 'ADVANCE')?.to ?? '';
}

export function applyStaleVersionError(
  currentVersion: number,
  message: string,
): StageModalConflictState {
  return {
    selectedStage: '',
    staleConflictNotice: message,
    conflictOnVersion: currentVersion,
  };
}

export function reconcileExternalVersionAdvance(
  existingNotice: string | null,
): StageModalConflictState {
  return {
    selectedStage: '',
    staleConflictNotice: existingNotice ?? EXTERNAL_CONFLICT_NOTICE,
    conflictOnVersion: null,
  };
}

export function isModalAwaitingConflictRefresh(params: {
  readonly currentVersion: number;
  readonly conflictOnVersion: number | null;
  readonly staleConflictNotice: string | null;
  readonly isRefreshing: boolean;
}): boolean {
  return (
    params.conflictOnVersion === params.currentVersion ||
    (params.staleConflictNotice !== null && params.isRefreshing)
  );
}
