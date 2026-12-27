import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@/generated/prisma/client";

// Reuse one client across hot reloads in development, but only while its class
// is current. Changing the schema generates a new class, and a client made from
// the old one doesn't know about new tables.
const globalForDb = globalThis as unknown as {
  prisma?: { client: PrismaClient; madeFrom: typeof PrismaClient };
};

const cached = globalForDb.prisma;

export const db =
  cached?.madeFrom === PrismaClient
    ? cached.client
    : new PrismaClient({
        adapter: new PrismaBetterSqlite3({ url: process.env.DATABASE_URL! }),
      });

if (process.env.NODE_ENV !== "production") {
  globalForDb.prisma = { client: db, madeFrom: PrismaClient };
}
