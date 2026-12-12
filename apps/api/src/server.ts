import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { createClock } from './core/clock.js';
import { createDatabase } from './database/connection.js';
import { seedDatabaseIfEmpty } from './database/seed.js';

const config = loadConfig();
const clock = createClock(config.fixedNow);
const db = createDatabase(config.dbPath);

seedDatabaseIfEmpty(db, clock);

const app = createApp({
  db,
  clock,
  stuckThresholdDays: config.stuckThresholdDays,
  sessionCookieName: config.sessionCookieName,
});

const server = app.listen(config.port, () => {
  console.log(
    `[API] Vendor Onboarding Tracker listening on http://localhost:${config.port} (threshold: ${config.stuckThresholdDays}d)`,
  );
});

function shutdown(): void {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
