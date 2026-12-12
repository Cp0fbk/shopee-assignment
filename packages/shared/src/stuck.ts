import type { Stage } from './stages.js';

export const DAY_IN_MS = 24 * 60 * 60 * 1000;
export const HOUR_IN_MS = 60 * 60 * 1000;
export const DEFAULT_STUCK_THRESHOLD_DAYS = 7;

export function getElapsedMsInStage(stageEnteredAt: Date, now: Date): number {
  return Math.max(0, now.getTime() - stageEnteredAt.getTime());
}

export function getDaysInStage(stageEnteredAt: Date, now: Date): number {
  return Math.floor(getElapsedMsInStage(stageEnteredAt, now) / DAY_IN_MS);
}

/**
 * A vendor is stuck iff it is not in ACTIVE stage and has remained in its
 * current stage for strictly more than `thresholdDays` 24-hour days.
 */
export function isVendorStuck(
  stage: Stage,
  stageEnteredAt: Date,
  now: Date,
  thresholdDays: number = DEFAULT_STUCK_THRESHOLD_DAYS,
): boolean {
  if (stage === 'ACTIVE') {
    return false;
  }
  const elapsedMs = now.getTime() - stageEnteredAt.getTime();
  return elapsedMs > thresholdDays * DAY_IN_MS;
}

/**
 * Formats elapsed stage duration while distinguishing exact whole days (e.g. "7d")
 * from fractional excess over a day boundary (e.g. "7d 2h" or "> 7d").
 */
export function formatStageDuration(stageEnteredAt: Date, now: Date): string {
  const elapsedMs = getElapsedMsInStage(stageEnteredAt, now);
  if (elapsedMs < HOUR_IN_MS) {
    const minutes = Math.floor(elapsedMs / (60 * 1000));
    return minutes <= 1 ? 'Just now' : `${minutes}m`;
  }
  if (elapsedMs < DAY_IN_MS) {
    const hours = Math.floor(elapsedMs / HOUR_IN_MS);
    return `${hours}h`;
  }

  const wholeDays = Math.floor(elapsedMs / DAY_IN_MS);
  const remainderMs = elapsedMs % DAY_IN_MS;
  const remainderHours = Math.floor(remainderMs / HOUR_IN_MS);

  if (remainderMs === 0) {
    return `${wholeDays}d`;
  }
  if (remainderHours === 0) {
    return `> ${wholeDays}d`;
  }
  return `${wholeDays}d ${remainderHours}h`;
}
