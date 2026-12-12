import type Database from 'better-sqlite3';
import type { CoordinatorDto } from '@vot/shared';

interface UserRow {
  id: string;
  username: string;
  name: string;
}

export class SqliteUserRepository {
  private readonly listStmt: Database.Statement<[], UserRow>;
  private readonly byUsernameStmt: Database.Statement<[string], UserRow>;
  private readonly byIdStmt: Database.Statement<[string], UserRow>;

  constructor(db: Database.Database) {
    this.listStmt = db.prepare<[], UserRow>(
      'SELECT id, username, name FROM users ORDER BY name ASC',
    );
    this.byUsernameStmt = db.prepare<[string], UserRow>(
      'SELECT id, username, name FROM users WHERE LOWER(username) = LOWER(?)',
    );
    this.byIdStmt = db.prepare<[string], UserRow>(
      'SELECT id, username, name FROM users WHERE id = ?',
    );
  }

  listAll(): CoordinatorDto[] {
    return this.listStmt.all();
  }

  findByUsername(username: string): CoordinatorDto | null {
    return this.byUsernameStmt.get(username) ?? null;
  }

  findById(id: string): CoordinatorDto | null {
    return this.byIdStmt.get(id) ?? null;
  }
}
