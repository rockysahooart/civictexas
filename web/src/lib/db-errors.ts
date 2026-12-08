// Classifies database errors without exposing connection details.

// Connection-level failures: the database is unreachable or rejected our login.
const UNAVAILABLE_CODES = new Set([
  "ECONNREFUSED", "ENOTFOUND", "ETIMEDOUT", "ECONNRESET", "EAI_AGAIN",
  "CONNECT_TIMEOUT", "CONNECTION_CLOSED", "CONNECTION_ENDED", "CONNECTION_DESTROYED",
  "28P01", // invalid password
  "28000", // invalid authorization (e.g. unknown role)
  "3D000", // database does not exist
  "57P01", "57P02", "57P03", // admin shutdown, crash shutdown, cannot connect now
  "53300", // too many connections
]);

export function errorCode(error: unknown): string {
  const code = (error as { code?: unknown })?.code;
  return typeof code === "string" ? code : "UNKNOWN";
}

// Supabase's pooler (Supavisor) refuses a new client once its limit is reached, with SQLSTATE XX000 and
// "(EMAXCONN) max client connections reached". It happens before any query runs, so retrying is safe.
export function isSaturated(error: unknown): boolean {
  const code = errorCode(error);
  if (code === "53300") return true; // too many connections
  const message = (error as { message?: unknown })?.message;
  return code === "XX000" && typeof message === "string" && message.includes("EMAXCONN");
}

export function isUnavailable(error: unknown): boolean {
  const code = errorCode(error);
  return UNAVAILABLE_CODES.has(code) || code.startsWith("08") || isSaturated(error); // class 08: connection exception
}
