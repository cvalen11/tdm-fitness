import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import path from "node:path";
import { fileURLToPath } from "node:url";
import "dotenv/config";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is not set.");
}

// Resolve the migrations folder relative to this file rather than the
// process's working directory, so this works identically whether it's
// run via `tsx src/db/migrate.ts` locally or `node dist/db/migrate.js`
// inside the container.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsFolder = path.join(__dirname, "migrations");

// A dedicated single connection for running migrations, separate from the
// app's pooled connection in client.ts.
const migrationClient = postgres(connectionString, { max: 1 });

async function main() {
  console.log("Running migrations...");
  await migrate(drizzle(migrationClient), { migrationsFolder });
  console.log("Migrations complete.");
  await migrationClient.end();
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
