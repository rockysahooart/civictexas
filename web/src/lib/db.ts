import "server-only";
import postgres from "postgres";
import { errorCode, isSaturated, isUnavailable } from "./db-errors";

// Server-side only. DATABASE_URL is never exposed to the browser.
//
// Every public query runs inside a transaction that switches to the `anon`
// role, so row-level security applies exactly as it would for any public
// client (e.g. unreviewed AI summaries stay hidden).

export class DataUnavailableError extends Error {}

type Sql = postgres.Sql;
export type Tx = postgres.TransactionSql;

const globalForDb = globalThis as unknown as { civictexasSql?: Sql };

function client(): Sql {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    console.error("[civictexas] DATABASE_URL is not set");
    throw new DataUnavailableError("DATABASE_URL is not configured");
  }
  if (!globalForDb.civictexasSql) {
    globalForDb.civictexasSql = postgres(url, {
      max: 5,
      prepare: false, // compatible with Supabase's transaction pooler
      idle_timeout: 20,
      connect_timeout: 10,
    });
  }
  return globalForDb.civictexasSql;
}

// When the pooler is full (a burst of visitors opens many function instances at once), wait briefly and try
// again before showing the reader that the data is unavailable.
const SATURATED_RETRY_MS = [200, 600];

export async function asPublic<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return (await client().begin(async (tx) => {
        await tx`set local role anon`;
        return fn(tx);
      })) as T;
    } catch (error) {
      if (error instanceof DataUnavailableError) throw error;
      if (isSaturated(error) && attempt < SATURATED_RETRY_MS.length) {
        await new Promise((resolve) => setTimeout(resolve, SATURATED_RETRY_MS[attempt] + Math.random() * 200));
        continue;
      }
      // Log only the error code: messages can contain connection details.
      console.error(`[civictexas] database error code=${errorCode(error)}${isSaturated(error) ? " (pooler full)" : ""}`);
      if (isUnavailable(error)) {
        throw new DataUnavailableError("The legislative database is unreachable");
      }
      throw error;
    }
  }
}
