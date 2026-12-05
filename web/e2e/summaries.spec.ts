import { expect, test } from "@playwright/test";
import postgres from "postgres";

// Renders an approved summary on a disposable local database. Never runs against production.
const WRITE = process.env.E2E_WRITE_URL;
const WRITE_DB = process.env.E2E_WRITE_DATABASE_URL;

test.describe("approved summary on a disposable database", () => {
  test.skip(!WRITE || !WRITE_DB, "set E2E_WRITE_URL and E2E_WRITE_DATABASE_URL to a local, disposable database");
  test.describe.configure({ mode: "serial" });

  let sql: postgres.Sql;
  let summaryId: string;
  let href: string;

  test.beforeAll(async () => {
    sql = postgres(WRITE_DB!, { max: 1 });
    const [bill] = await sql`
      select b.id as bill_id, b.session_id, b.bill_type, b.bill_number, v.id as version_id, d.id as doc_id, d.content_hash
      from bills b join bill_versions v on v.bill_id = b.id
      join source_documents d on d.bill_version_id = v.id and d.is_current and d.doc_type = 'bill_text'
      where d.source_url !~* 'pdf$' and length(d.plain_text) > 1000
        and not exists (select 1 from ai_summaries s where s.bill_version_id = v.id and s.review_status = 'approved')
      order by b.session_id desc, b.bill_number limit 1`;
    href = `/bills/${bill.session_id}/${bill.bill_type}${bill.bill_number}`;
    // SYNTHETIC content: exercises the layout only; not a summary of this bill.
    const content = {
      overview: { text: "SYNTHETIC overview sentence for a layout test.", citations: [{ section: "SECTION 1", quote: "synthetic quote one" }] },
      key_provisions: [{ text: "SYNTHETIC provision.", citations: [{ section: "SECTION 1", quote: "synthetic quote one" }] }],
      changes_to_existing_law: [{ text: "SYNTHETIC change.", citations: [{ section: "SECTION 2", quote: "synthetic quote two" }] }],
      exceptions_and_conditions: [{ text: "SYNTHETIC exception.", citations: [{ section: "SECTION 2", quote: "synthetic quote two" }] }],
      affected_groups: [
        { group: "SYNTHETIC group A", effect: "would be named in the test.", basis: "stated", citations: [{ section: "SECTION 1", quote: "synthetic quote one" }] },
        { group: "SYNTHETIC group B", effect: "could be affected in the test.", basis: "inferred", citations: [] },
      ],
      effective_dates: [{ text: "SYNTHETIC date.", citations: [{ section: "SECTION 3", quote: "synthetic quote three" }] }],
      fiscal_information: null,
      uncertainties: ["SYNTHETIC uncertainty."],
      population_impacts: [
        { population: "renters", applicability: "conditional", explanation: "SYNTHETIC renters could be covered.", condition: "SYNTHETIC condition", citations: [{ section: "SECTION 1", quote: "synthetic quote one" }] },
        { population: "veterans", applicability: "direct", explanation: "SYNTHETIC veterans would be named.", condition: null, citations: [{ section: "SECTION 2", quote: "synthetic quote two" }] },
      ],
    };
    const [row] = await sql`
      insert into ai_summaries (bill_id, bill_version_id, source_document_id, source_content_hash, provider, model_id,
                                prompt_version, content, validation, review_status, reviewed_at, review_notes)
      values (${bill.bill_id}, ${bill.version_id}, ${bill.doc_id}, ${bill.content_hash}, 'anthropic', 'claude-opus-5-5',
              'e2e', ${sql.json(content)}, ${sql.json({ passed: true })}, 'approved', now(), 'e2e fixture')
      returning id`;
    summaryId = row.id;
  });

  test.afterAll(async () => {
    if (summaryId) await sql`delete from ai_summaries where id = ${summaryId}`;
    await sql.end();
  });

  test("meaning and impact sections show the summary with provenance and sources", async ({ page }) => {
    await page.goto(`${WRITE}${href}`);
    const meaning = page.locator("#meaning");
    await expect(meaning.getByText("SYNTHETIC overview sentence")).toBeVisible();
    await expect(meaning.getByText(/Summary of the .+ version, checked against the official text/)).toBeVisible();
    // AI is described only on Sources & Transparency, never in the summary interface.
    await expect(page.locator("main")).not.toContainText(/\bAI\b|artificial intelligence|Claude|Anthropic|language model|generated/i);
    await expect(meaning.getByRole("heading", { level: 3, name: "Exceptions and conditions" })).toBeVisible();
    await meaning.getByText(/What this summary can't tell you \(1\)/).click();
    await expect(meaning.getByText("SYNTHETIC uncertainty.")).toBeVisible();
    await expect(meaning.getByRole("heading", { name: "When it would take effect" })).toBeVisible();
    await expect(meaning.getByText("We haven't published")).toHaveCount(0);
    await meaning.getByText(/Quoted from the official text \(3\)/).click();
    await expect(meaning.getByText("synthetic quote two")).toBeVisible();
    await expect(meaning.getByRole("link", { name: "How summaries are made" })).toHaveAttribute("href", "/transparency#summaries");

    const impact = page.locator("#impact");
    await expect(impact.getByText("SYNTHETIC group A")).toBeVisible();
    await expect(impact.getByText("Stated in the bill", { exact: true })).toBeVisible();
    await expect(impact.getByText("Inferred", { exact: true })).toBeVisible();
    await expect(impact.getByText(/This is not legal advice/)).toBeVisible();
    await expect(impact.getByText("so we won't guess")).toHaveCount(0);
    // Groups from the impact taxonomy, strongest first, with level and condition.
    await expect(impact.getByRole("heading", { name: "Groups it could apply to" })).toBeVisible();
    const groups = impact.locator("section[aria-labelledby=impact-groups] li");
    await expect(groups.nth(0)).toContainText("Veterans and military families");
    await expect(groups.nth(0)).toContainText("Direct");
    await expect(groups.nth(1)).toContainText("Renters");
    await expect(groups.nth(1)).toContainText("Condition: SYNTHETIC condition");
  });

  test("the directory filter shows reviewed classifications ahead of unchecked ones", async ({ page }) => {
    await page.goto(`${WRITE}/bills`, { waitUntil: "networkidle" });
    await page.getByText("Find bills by who they could apply to").click();
    await page.locator("details", { has: page.locator("summary", { hasText: "Military and veterans" }) }).last().locator("summary").click();
    await page.getByRole("checkbox", { name: "Veterans and military families", exact: true }).check();
    const first = page.locator("#impact-results-heading ~ ol > li").first();
    await expect(first).toContainText("Applies directly. SYNTHETIC veterans would be named.");
    await expect(page.getByText(/^1 checked against the bill text/)).toBeVisible();
  });
});
