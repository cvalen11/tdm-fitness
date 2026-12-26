import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema.js";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error(
    "DATABASE_URL is not set. Check your .env file / docker-compose environment."
  );
}

// A small connection pool is plenty for a few people on a 4GB box.
const queryClient = postgres(connectionString, { max: 5 });

export const db = drizzle(queryClient, { schema });

/** What db.transaction() hands to its callback. */
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
