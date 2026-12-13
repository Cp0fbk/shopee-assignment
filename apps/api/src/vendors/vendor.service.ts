import {
  getStageIndex,
  validateTransition,
  type CoordinatorDto,
  type Stage,
  type VendorDto,
  type VendorHistoryResponseDto,
  type VendorListResponseDto,
} from '@vot/shared';
import type { Clock } from '../core/clock.js';
import { InvalidTransitionError, NotFoundError, StaleVersionError } from '../core/errors.js';
import type { HistoryRecord, HistoryRepository } from './history.repository.js';
import { toVendorDto, toVendorHistoryEntryDto } from './vendor.mapper.js';
import type { SqliteVendorRepository } from './vendor.repository.js';

export type TransactionRunner = <T>(work: () => T) => T;

export interface UpdateVendorStageCommand {
  readonly vendorId: string;
  readonly newStage: Stage;
  readonly expectedVersion: number;
  readonly note?: string;
  readonly actor: CoordinatorDto;
}

export interface VendorServiceDeps {
  readonly vendorRepo: SqliteVendorRepository;
  readonly historyRepo: HistoryRepository;
  readonly clock: Clock;
  readonly runInTransaction: TransactionRunner;
  readonly stuckThresholdDays: number;
}

function computeRollbackStageEnteredAt(
  entriesNewestFirst: readonly HistoryRecord[],
  targetStage: Stage,
  now: Date,
): string {
  const chronological = [...entriesNewestFirst].reverse();
  const targetIndex = getStageIndex(targetStage);

  let cycleStartIndex = 0;
  for (let i = chronological.length - 1; i >= 0; i -= 1) {
    const entry = chronological[i];
    if (
      entry &&
      entry.newStage === targetStage &&
      (entry.previousStage === null || getStageIndex(entry.previousStage) < targetIndex)
    ) {
      cycleStartIndex = i;
      break;
    }
  }

  let elapsedInTargetMs = 0;
  const nowMs = now.getTime();

  for (let i = cycleStartIndex; i < chronological.length; i += 1) {
    const entry = chronological[i];
    if (!entry || entry.newStage !== targetStage) {
      continue;
    }
    const startMs = new Date(entry.changedAt).getTime();
    const nextEntry = chronological[i + 1];
    const endMs = nextEntry ? new Date(nextEntry.changedAt).getTime() : nowMs;

    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs) {
      elapsedInTargetMs += endMs - startMs;
    }
  }

  return new Date(nowMs - elapsedInTargetMs).toISOString();
}

function compareVendorsForOpsPriority(a: VendorDto, b: VendorDto): number {
  if (a.isStuck !== b.isStuck) {
    return a.isStuck ? -1 : 1;
  }
  const aIsActive = a.stage === 'ACTIVE';
  const bIsActive = b.stage === 'ACTIVE';
  if (aIsActive !== bIsActive) {
    return aIsActive ? 1 : -1;
  }
  if (b.elapsedMs !== a.elapsedMs) {
    return b.elapsedMs - a.elapsedMs;
  }
  return a.name.localeCompare(b.name);
}

export class VendorService {
  private readonly vendorRepo: SqliteVendorRepository;
  private readonly historyRepo: HistoryRepository;
  private readonly clock: Clock;
  private readonly runInTransaction: TransactionRunner;
  private readonly stuckThresholdDays: number;

  constructor(deps: VendorServiceDeps) {
    this.vendorRepo = deps.vendorRepo;
    this.historyRepo = deps.historyRepo;
    this.clock = deps.clock;
    this.runInTransaction = deps.runInTransaction;
    this.stuckThresholdDays = deps.stuckThresholdDays;
  }

  listVendors(): VendorListResponseDto {
    const now = this.clock.now();
    const vendors = this.vendorRepo
      .findAll()
      .map((record) => toVendorDto(record, now, this.stuckThresholdDays))
      .sort(compareVendorsForOpsPriority);

    return {
      vendors,
      meta: {
        now: now.toISOString(),
        stuckThresholdDays: this.stuckThresholdDays,
      },
    };
  }

  updateStage(command: UpdateVendorStageCommand): VendorDto {
    return this.runInTransaction(() => {
      const existing = this.vendorRepo.findById(command.vendorId);
      if (!existing) {
        throw new NotFoundError(`Vendor "${command.vendorId}" was not found.`);
      }

      if (existing.version !== command.expectedVersion) {
        throw new StaleVersionError();
      }

      const validation = validateTransition(existing.stage, command.newStage, command.note);
      if (!validation.ok) {
        throw new InvalidTransitionError(validation.message);
      }

      const now = this.clock.now();
      const nowIso = now.toISOString();

      const stageEnteredAt =
        validation.kind === 'ROLLBACK'
          ? computeRollbackStageEnteredAt(
              this.historyRepo.listByVendorId(existing.id),
              command.newStage,
              now,
            )
          : nowIso;

      const updated = this.vendorRepo.updateStageWithVersion({
        id: existing.id,
        expectedVersion: command.expectedVersion,
        newStage: command.newStage,
        stageEnteredAt,
        notes: validation.normalizedNote,
      });

      if (!updated) {
        throw new StaleVersionError();
      }

      this.historyRepo.append({
        vendorId: existing.id,
        previousStage: existing.stage,
        newStage: command.newStage,
        changedById: command.actor.id,
        note: validation.normalizedNote,
        changedAt: nowIso,
      });

      const refreshed = this.vendorRepo.findById(existing.id);
      if (!refreshed) {
        throw new NotFoundError(`Vendor "${existing.id}" disappeared during update.`);
      }

      return toVendorDto(refreshed, now, this.stuckThresholdDays);
    });
  }

  getVendorHistory(vendorId: string): VendorHistoryResponseDto {
    const existing = this.vendorRepo.findById(vendorId);
    if (!existing) {
      throw new NotFoundError(`Vendor "${vendorId}" was not found.`);
    }

    const entries = this.historyRepo.listByVendorId(vendorId).map(toVendorHistoryEntryDto);

    return {
      vendorId: existing.id,
      vendorName: existing.name,
      entries,
    };
  }
}
