import type Database from 'better-sqlite3';
import { isStage, type CoordinatorDto, type Stage } from '@vot/shared';

export interface HistoryRecord {
  id: number;
  vendorId: string;
  previousStage: Stage | null;
  newStage: Stage;
  changedBy: CoordinatorDto | null;
  note: string | null;
  changedAt: string;
}

export interface AppendHistoryParams {
  vendorId: string;
  previousStage: Stage;
  newStage: Stage;
  changedById: string;
  note: string | null;
  changedAt: string;
}

/**
 * Strictly append-only audit log repository.
 * Intentionally exposes no update or delete operations.
 */
export interface HistoryRepository {
  listByVendorId(vendorId: string): HistoryRecord[];
  append(params: AppendHistoryParams): void;
}

interface HistoryJoinRow {
  id: number;
  vendor_id: string;
  previous_stage: string | null;
  new_stage: string;
  note: string | null;
  changed_at: string;
  actor_id: string | null;
  actor_username: string | null;
  actor_name: string | null;
}

function mapRowToHistoryRecord(row: HistoryJoinRow): HistoryRecord {
  if (row.previous_stage !== null && !isStage(row.previous_stage)) {
    throw new Error(`Invalid previous_stage "${row.previous_stage}" in history row ${row.id}`);
  }
  if (!isStage(row.new_stage)) {
    throw new Error(`Invalid new_stage "${row.new_stage}" in history row ${row.id}`);
  }

  const changedBy: CoordinatorDto | null =
    row.actor_id && row.actor_username && row.actor_name
      ? {
          id: row.actor_id,
          username: row.actor_username,
          name: row.actor_name,
        }
      : null;

  return {
    id: row.id,
    vendorId: row.vendor_id,
    previousStage: row.previous_stage,
    newStage: row.new_stage,
    changedBy,
    note: row.note,
    changedAt: row.changed_at,
  };
}

export class SqliteHistoryRepository implements HistoryRepository {
  private readonly listByVendorStmt: Database.Statement<[string], HistoryJoinRow>;
  private readonly appendStmt: Database.Statement<
    [string, string, string, string, string | null, string]
  >;

  constructor(db: Database.Database) {
    this.listByVendorStmt = db.prepare<[string], HistoryJoinRow>(`
      SELECT
        h.id,
        h.vendor_id,
        h.previous_stage,
        h.new_stage,
        h.note,
        h.changed_at,
        u.id AS actor_id,
        u.username AS actor_username,
        u.name AS actor_name
      FROM vendor_stage_history h
      LEFT JOIN users u ON u.id = h.changed_by
      WHERE h.vendor_id = ?
      ORDER BY h.changed_at DESC, h.id DESC
    `);

    this.appendStmt = db.prepare<[string, string, string, string, string | null, string]>(`
      INSERT INTO vendor_stage_history (
        vendor_id,
        previous_stage,
        new_stage,
        changed_by,
        note,
        changed_at
      ) VALUES (?, ?, ?, ?, ?, ?)
    `);
  }

  listByVendorId(vendorId: string): HistoryRecord[] {
    return this.listByVendorStmt.all(vendorId).map(mapRowToHistoryRecord);
  }

  append(params: AppendHistoryParams): void {
    this.appendStmt.run(
      params.vendorId,
      params.previousStage,
      params.newStage,
      params.changedById,
      params.note,
      params.changedAt,
    );
  }
}
