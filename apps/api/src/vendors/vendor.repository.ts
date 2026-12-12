import type Database from 'better-sqlite3';
import { isStage, type CoordinatorDto, type Stage } from '@vot/shared';

export interface VendorRecord {
  id: string;
  name: string;
  region: string;
  stage: Stage;
  stageEnteredAt: string;
  owner: CoordinatorDto;
  notes: string | null;
  version: number;
}

export interface UpdateVendorStageRowParams {
  id: string;
  expectedVersion: number;
  newStage: Stage;
  stageEnteredAt: string;
  notes: string | null;
}

interface VendorJoinRow {
  id: string;
  name: string;
  region: string;
  stage: string;
  stage_entered_at: string;
  notes: string | null;
  version: number;
  owner_id: string;
  owner_username: string;
  owner_name: string;
}

const SELECT_VENDOR_SQL = `
  SELECT
    v.id,
    v.name,
    v.region,
    v.stage,
    v.stage_entered_at,
    v.notes,
    v.version,
    u.id AS owner_id,
    u.username AS owner_username,
    u.name AS owner_name
  FROM vendors v
  INNER JOIN users u ON u.id = v.coordinator_id
`;

function mapRowToVendorRecord(row: VendorJoinRow): VendorRecord {
  if (!isStage(row.stage)) {
    throw new Error(`Corrupted stage value "${row.stage}" on vendor "${row.id}"`);
  }
  return {
    id: row.id,
    name: row.name,
    region: row.region,
    stage: row.stage,
    stageEnteredAt: row.stage_entered_at,
    notes: row.notes,
    version: row.version,
    owner: {
      id: row.owner_id,
      username: row.owner_username,
      name: row.owner_name,
    },
  };
}

export class SqliteVendorRepository {
  private readonly findAllStmt: Database.Statement<[], VendorJoinRow>;
  private readonly findByIdStmt: Database.Statement<[string], VendorJoinRow>;
  private readonly updateStageStmt: Database.Statement<
    [string, string, string | null, string, number]
  >;

  constructor(db: Database.Database) {
    this.findAllStmt = db.prepare<[], VendorJoinRow>(`${SELECT_VENDOR_SQL} ORDER BY v.name ASC`);
    this.findByIdStmt = db.prepare<[string], VendorJoinRow>(`${SELECT_VENDOR_SQL} WHERE v.id = ?`);
    this.updateStageStmt = db.prepare<[string, string, string | null, string, number]>(`
      UPDATE vendors
      SET stage = ?,
          stage_entered_at = ?,
          notes = ?,
          version = version + 1
      WHERE id = ? AND version = ?
    `);
  }

  findAll(): VendorRecord[] {
    return this.findAllStmt.all().map(mapRowToVendorRecord);
  }

  findById(id: string): VendorRecord | null {
    const row = this.findByIdStmt.get(id);
    return row ? mapRowToVendorRecord(row) : null;
  }

  updateStageWithVersion(params: UpdateVendorStageRowParams): boolean {
    const result = this.updateStageStmt.run(
      params.newStage,
      params.stageEnteredAt,
      params.notes,
      params.id,
      params.expectedVersion,
    );
    return result.changes === 1;
  }
}
