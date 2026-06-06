#!/usr/bin/env node
/**
 * Production startup script for all-inkl / Passenger
 *
 * Runs DB migration, then starts the Next.js standalone server.
 * Set environment variables in all-inkl KAS or via .env.production
 */

const { execSync } = require("child_process");
const path = require("path");

// Load .env.production if it exists
try {
  require("dotenv").config({ path: path.join(__dirname, "..", ".env.production") });
} catch {}

// Run migration on startup
console.log("[startup] Running database migration...");
try {
  execSync("node --import tsx/esm src/db/migrate.ts", {
    stdio: "inherit",
    cwd: path.join(__dirname, ".."),
    env: process.env,
  });
} catch (e) {
  console.error("[startup] Migration warning:", e.message);
}

// Start Next.js standalone server
console.log("[startup] Starting Next.js server...");
require(path.join(__dirname, "..", ".next", "standalone", "server.js"));
