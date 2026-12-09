// The reviewed keywords of the bill page headlines (src/lib/headline-keywords.json), kept in step with the
// headlines themselves. Read-only: it opens a read-only transaction as the public `anon` role, exactly as the site
// reads, and never writes to the database. Prints counts and bill identifiers only, never connection details.
//
//   node scripts/headline-keywords.mjs export <file>   every current headline, for drafting or reviewing keywords
//   node scripts/headline-keywords.mjs check           headlines with no entry, and entries whose headline changed
//
// DATABASE_URL must be set (load it in a subshell; never echo it). Headlines are made by the same headlineOf the
// bill page uses, so an entry's `headline` is exactly the text the reader sees.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import postgres from "postgres";
import { runnerImport } from "vite";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const FILE = join(ROOT, "src/lib/headline-keywords.json");

async function currentHeadlines() {
  const { module: edition } = await runnerImport(join(ROOT, "src/lib/impact/edition.ts"), {
    resolve: { alias: { "@": join(ROOT, "src") } },
  });
  const url = process.env.DATABASE_URL?.trim();
  if (!url) throw new Error("DATABASE_URL is not set");
  const sql = postgres(url, { max: 1, prepare: false, connect_timeout: 10 });
  try {
    const rows = await sql.begin("read only", async (tx) => {
      await tx`set local role anon`;
      // The newest approved summary of each bill leads its page (RLS shows the public only approved summaries).
      return tx`
        select distinct on (b.id) b.session_id, b.bill_type, b.bill_number, b.status, s.content
        from ai_summaries s
        join bill_versions v on v.id = s.bill_version_id
        join bills b on b.id = s.bill_id
        order by b.id, v.ordinal desc`;
    });
    return rows
      .map((r) => ({
        key: `${r.session_id}/${r.bill_type}${r.bill_number}`,
        headline: edition.headlineOf(r.content.overview.text, r.bill_type, r.status).headline,
      }))
      .sort((a, b) => a.key.localeCompare(b.key, "en", { numeric: true }));
  } finally {
    await sql.end();
  }
}

const [mode, out] = process.argv.slice(2);
const current = await currentHeadlines();
if (mode === "export" && out) {
  writeFileSync(out, `${JSON.stringify(current, null, 2)}\n`);
  console.log(`${current.length} headlines written`);
} else if (mode === "check") {
  const reviewed = JSON.parse(readFileSync(FILE, "utf8"));
  const missing = current.filter((c) => !reviewed[c.key]);
  const stale = current.filter((c) => reviewed[c.key] && reviewed[c.key].headline !== c.headline);
  console.log(`${current.length} headlines, ${Object.keys(reviewed).length} reviewed entries`);
  console.log(`no entry (${missing.length}): ${missing.map((c) => c.key).join(" ") || "none"}`);
  console.log(`headline changed since review (${stale.length}): ${stale.map((c) => c.key).join(" ") || "none"}`);
  process.exitCode = missing.length || stale.length ? 1 : 0;
} else {
  console.error("usage: node scripts/headline-keywords.mjs export <file> | check");
  process.exitCode = 2;
}
