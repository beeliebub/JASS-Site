import { PrismaClient } from "@/app/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/**
 * Saving a transaction fails while a backup has been reading the file for more than five seconds. SQLite keeps such a
 * transaction open for another try, but Prisma lets go of it without ending it, and then nobody can save anything or
 * open a page until the site is started again. So what a failed transaction leaves open is rolled back here.
 */
class Adapter extends PrismaBetterSqlite3 {
  override async connect() {
    const connection = await super.connect();
    const { client } = connection as unknown as { client: { inTransaction: boolean; exec(sql: string): unknown } };
    const start = connection.startTransaction.bind(connection);
    connection.startTransaction = async (isolationLevel) => {
      const transaction = await start(isolationLevel);
      const release = transaction.rollback.bind(transaction);
      transaction.rollback = async () => {
        try {
          if (client.inTransaction) client.exec("ROLLBACK");
        } finally {
          await release();
        }
      };
      return transaction;
    };
    return connection;
  }
}

const adapter = new Adapter({
  url: process.env.DATABASE_URL ?? "file:./prisma/dev.db",
});

/** Transactions run one after the other, and bringing back a page with all its
 * blocks takes a while, so the few seconds Prisma allows by default are too short. */
const TRANSACTION_OPTIONS = { maxWait: 20_000, timeout: 60_000 };

export const prisma = globalForPrisma.prisma ?? new PrismaClient({ adapter, transactionOptions: TRANSACTION_OPTIONS });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
