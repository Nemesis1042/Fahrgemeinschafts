import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import path from "path";
import * as schema from "./schema";

const dbPath = path.join(process.cwd(), "src", "db", "app.db");

const client = createClient({ url: `file:${dbPath}` });

export const db = drizzle(client, { schema });
