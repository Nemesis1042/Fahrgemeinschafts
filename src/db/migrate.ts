import { createClient } from "@libsql/client";
import path from "path";

function getDbUrl(): string {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  return `file:${path.join(process.cwd(), "src", "db", "app.db")}`;
}

const client = createClient({ url: getDbUrl() });

const newColumns = [
  "ALTER TABLE events ADD COLUMN admin_pin TEXT",
  "ALTER TABLE events ADD COLUMN cost_per_km REAL NOT NULL DEFAULT 0.20",
  "ALTER TABLE participants ADD COLUMN wants_return INTEGER NOT NULL DEFAULT 0",
  "ALTER TABLE participants ADD COLUMN max_detour_km REAL",
  "ALTER TABLE participants ADD COLUMN confirmed INTEGER NOT NULL DEFAULT 0",
];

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
      max_detour_km REAL,
      wants_return INTEGER NOT NULL DEFAULT 0,
      confirmed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
  `);
  for (const sql of newColumns) {
    try { await client.execute(sql); } catch { /* column exists */ }
  }
  console.log(`Database migrated: ${getDbUrl()}`);
}

main().catch(console.error);
