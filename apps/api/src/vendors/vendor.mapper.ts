import {
  getAllowedTransitions,
  getDaysInStage,
  getElapsedMsInStage,
  isVendorStuck,
  type VendorDto,
  type VendorHistoryEntryDto,
} from '@vot/shared';
import type { HistoryRecord } from './history.repository.js';
import type { VendorRecord } from './vendor.repository.js';

export function toVendorDto(
  record: VendorRecord,
  now: Date,
  stuckThresholdDays: number,
): VendorDto {
  const enteredAt = new Date(record.stageEnteredAt);
  if (Number.isNaN(enteredAt.getTime())) {
    throw new Error(
      `Invalid stageEnteredAt timestamp "${record.stageEnteredAt}" on vendor "${record.id}"`,
    );
  }
  return {
    id: record.id,
    name: record.name,
    region: record.region,
    stage: record.stage,
    stageEnteredAt: record.stageEnteredAt,
    daysInStage: getDaysInStage(enteredAt, now),
    elapsedMs: getElapsedMsInStage(enteredAt, now),
    isStuck: isVendorStuck(record.stage, enteredAt, now, stuckThresholdDays),
    owner: record.owner,
    notes: record.notes,
    version: record.version,
    allowedTransitions: getAllowedTransitions(record.stage),
  };
}

export function toVendorHistoryEntryDto(record: HistoryRecord): VendorHistoryEntryDto {
  return {
    id: record.id,
    vendorId: record.vendorId,
    previousStage: record.previousStage,
    newStage: record.newStage,
    changedBy: record.changedBy,
    note: record.note,
    changedAt: record.changedAt,
    isInitialImport: record.previousStage === null && record.changedBy === null,
  };
}
