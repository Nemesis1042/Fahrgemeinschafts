import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import path from "path";
import * as schema from "./schema";

function getDbUrl(): string {
  // Production: set DATABASE_URL in environment, e.g.:
  //   DATABASE_URL=file:/www/htdocs/user/app-data/fahrgemeinschaft.db
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  // Development fallback
  return `file:${path.join(process.cwd(), "src", "db", "app.db")}`;
}

const client = createClient({ url: getDbUrl() });

export const db = drizzle(client, { schema });
