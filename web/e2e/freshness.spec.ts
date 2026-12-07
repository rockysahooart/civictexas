import { expect, test } from "@playwright/test";
import postgres from "postgres";

// Simulates a missed sync on a disposable local database and checks what readers see:
// a freshness notice while the record is overdue, none once a sync succeeds again.
// Never runs against production.
const WRITE = process.env.E2E_WRITE_URL;
const WRITE_DB = process.env.E2E_WRITE_DATABASE_URL;

test.describe("freshness notices on a disposable database", () => {
  test.skip(!WRITE || !WRITE_DB, "set E2E_WRITE_URL and E2E_WRITE_DATABASE_URL to a local, disposable database");
  test.describe.configure({ mode: "serial" });

  let sql: postgres.Sql;
  let href: string;
  let billId: string;
  let original: { bill: Date; session: Date | null };

  test.beforeAll(async () => {
    sql = postgres(WRITE_DB!, { max: 1 });
    const [bill] = await sql`
      select b.id, b.session_id, b.bill_type, b.bill_number, b.last_synced_at,
             (select last_successful_at from sync_state where source_id = 'tlc_ftp' and session_id = b.session_id) as session_at
      from bills b join legislative_sessions s on s.id = b.session_id
      where s.end_date is null or s.end_date > now()
      order by b.bill_number limit 1`;
    billId = bill.id;
    href = `/bills/${bill.session_id}/${bill.bill_type}${bill.bill_number}`;
    original = { bill: bill.last_synced_at, session: bill.session_at };
  });

  test.afterAll(async () => {
    await sql`update bills set last_synced_at = ${original.bill} where id = ${billId}`;
    if (original.session)
      await sql`update sync_state set last_successful_at = ${original.session}
                where source_id = 'tlc_ftp' and session_id = (select session_id from bills where id = ${billId})`;
    await sql.end();
  });

  async function setChecked(hoursAgo: number, billHoursAgo = hoursAgo) {
    await sql`update bills set last_synced_at = now() - make_interval(hours => ${billHoursAgo}) where id = ${billId}`;
    await sql`update sync_state set last_successful_at = now() - make_interval(hours => ${hoursAgo})
              where source_id = 'tlc_ftp' and session_id = (select session_id from bills where id = ${billId})`;
  }

  test("a missed sync shows a concise notice on the bill page", async ({ page }) => {
    await setChecked(10);
    await page.goto(`${WRITE}${href}`);
    const notice = page.getByText(/Last checked against the official source .* ago/);
    await expect(notice).toBeVisible();
    await expect(notice).toContainText("we aim to check every three hours");
    await page.goto(`${WRITE}/transparency#sync`);
    await expect(page.getByText(/our check is delayed; a catch-up check is scheduled/).first()).toBeVisible();
  });

  test("an unchanged bill is current when its session was checked recently", async ({ page }) => {
    // Incremental syncs only touch changed bills: the bill's own timestamp is old,
    // but the session check is recent, so the record is current.
    await setChecked(1, 40);
    await page.goto(`${WRITE}${href}`);
    await expect(page.getByText(/Last checked against the official source/)).toHaveCount(0);
  });

  test("recovery removes the notice", async ({ page }) => {
    await setChecked(10);
    await page.goto(`${WRITE}${href}`);
    await expect(page.getByText(/Last checked against the official source/)).toBeVisible();
    await setChecked(0);
    await page.reload();
    await expect(page.getByText(/Last checked against the official source/)).toHaveCount(0);
  });
});
