import fs from 'node:fs';
import { loadConfig } from '../config.js';
import { createClock } from '../core/clock.js';
import { createDatabase } from './connection.js';
import { seedDatabaseIfEmpty } from './seed.js';

const config = loadConfig();
if (config.dbPath !== ':memory:') {
  for (const suffix of ['', '-wal', '-shm']) {
    const filePath = `${config.dbPath}${suffix}`;
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
}

const clock = createClock(config.fixedNow);
const db = createDatabase(config.dbPath);
seedDatabaseIfEmpty(db, clock);
db.close();

console.log(`Database reset and seeded at ${config.dbPath}`);
