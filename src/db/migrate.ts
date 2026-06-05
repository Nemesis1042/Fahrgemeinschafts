import { createClient } from "@libsql/client";
import path from "path";

const dbPath = path.join(process.cwd(), "src", "db", "app.db");
const client = createClient({ url: `file:${dbPath}` });

async function main() {
  await client.executeMultiple(`
    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      destination TEXT NOT NULL,
      dest_lat REAL,
      dest_lng REAL,
      date TEXT,
      invite_code TEXT NOT NULL UNIQUE,
      admin_pin TEXT,
      cost_per_km REAL NOT NULL DEFAULT 0.20,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS participants (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      address TEXT NOT NULL,
      lat REAL,
      lng REAL,
      can_drive INTEGER NOT NULL DEFAULT 0,
      seats INTEGER NOT NULL DEFAULT 0,
      wants_return INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    -- Add new columns to existing tables if they don't exist
    ALTER TABLE events ADD COLUMN admin_pin TEXT;
    ALTER TABLE events ADD COLUMN cost_per_km REAL NOT NULL DEFAULT 0.20;
    ALTER TABLE participants ADD COLUMN wants_return INTEGER NOT NULL DEFAULT 0;
  `);
  console.log("Database migrated successfully");
}

main().catch((e) => {
  // Ignore "duplicate column" errors from ALTER TABLE on fresh DBs
  if (!String(e).includes("duplicate column")) console.error(e);
  else console.log("Database already up to date");
});
