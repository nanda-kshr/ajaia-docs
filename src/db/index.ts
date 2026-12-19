import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as {
  libsqlClient?: Client;
  drizzleDb?: LibSQLDatabase<typeof schema>;
};

export function createDbClient(): Client {
  const url = process.env.DATABASE_URL || "file:local.db";
  const authToken = process.env.DATABASE_AUTH_TOKEN || undefined;
  return createClient({ url, authToken });
}

export function getDb(): LibSQLDatabase<typeof schema> {
  if (!globalForDb.drizzleDb) {
    const client = globalForDb.libsqlClient ?? createDbClient();
    globalForDb.libsqlClient = client;
    globalForDb.drizzleDb = drizzle(client, { schema });
  }
  return globalForDb.drizzleDb;
}

export const db = getDb();
export type AppDatabase = LibSQLDatabase<typeof schema>;
