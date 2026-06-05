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
      created_at TEXT NOT NULL
    );
  `);
  console.log("Database migrated successfully");
}

main().catch(console.error);
