import "server-only";
import { asPublic, type Tx } from "./db";
import { PAGE_SIZE, type BillFilters } from "./search-params";

export type BillListItem = {
  id: string;
  session_id: string;
  bill_type: string;
  bill_number: number;
  identifier: string;
  chamber: string;
  caption: string;
  status: string;
  status_date: string | null;
  last_action_text: string | null;
  last_action_date: string | null;
  last_synced_at: Date;
  /** Date of the official "Filed" action in the bill's history. */
  filed_date?: string | null;
};

export type Session = {
  id: string;
  name: string;
  end_date: string | null;
  bill_count: number;
};

export type Freshness = {
  session_id: string;
  last_successful_at: Date | null;
  /** The Legislature's change-index time when we last checked (Central time text; see lib/freshness). */
  upstream_cursor: string | null;
  last_run_status: string | null;
  last_run_finished_at: Date | null;
};

export async function getSessions(): Promise<Session[]> {
  return asPublic(
    (tx) => tx<Session[]>`
      select s.id, s.name, s.end_date::text as end_date, count(b.id)::int as bill_count
      from legislative_sessions s left join bills b on b.session_id = s.id
      group by s.id order by s.legislature_number desc, s.id desc`,
  );
}

export async function getFreshness(): Promise<Freshness[]> {
  return asPublic(
    (tx) => tx<Freshness[]>`
      select s.id as session_id, st.last_successful_at, st.cursor as upstream_cursor,
             r.status as last_run_status, r.finished_at as last_run_finished_at
      from legislative_sessions s
      left join sync_state st on st.session_id = s.id and st.source_id = 'tlc_ftp'
      left join lateral (
        select status, finished_at from sync_runs
        where session_id = s.id and source_id = 'tlc_ftp' order by started_at desc limit 1) r on true
      order by s.legislature_number desc`,
  );
}

export async function getTopics(
  session: string | null,
  limit = 40,
): Promise<string[]> {
  const rows = await asPublic(
    (tx) => tx<{ topic: string }[]>`
      select topic from (
        select unnest(subjects) as topic from bills
        where ${session ? tx`session_id = ${session}` : tx`true`}) t
      group by topic order by count(*) desc, topic limit ${limit}`,
  );
  return rows.map((r) => r.topic).sort((a, b) => a.localeCompare(b));
}

// The official filing date is the date of the "Filed" action in the Legislature's bill history (every bill has
// one). Same-day filings are ordered by session (newest first), measure type, then bill number, highest first:
// numbers are assigned in filing order. summarization/civictexas_summarize/pipeline.py uses the same order.
const filedDateJoin = (tx: Tx) => tx`
  left join lateral (select min(a.action_date) as filed_date from bill_actions a
                     where a.bill_id = b.id and a.description ilike 'Filed%') fd on true`;
const filedOrder = (
  tx: Tx,
) => tx`fd.filed_date desc nulls last, b.session_id desc,
  array_position(array['HB','SB','HJR','SJR','HCR','SCR','HR','SR'], b.bill_type), b.bill_number desc`;

export async function searchBills(
  filters: BillFilters,
): Promise<{ bills: BillListItem[]; total: number }> {
  return asPublic(async (tx) => {
    const conditions = [];
    if (filters.billNumber) {
      conditions.push(
        tx`b.bill_type = ${filters.billNumber.billType} and b.bill_number = ${filters.billNumber.number}`,
      );
    } else if (filters.q) {
      conditions.push(
        tx`b.search @@ websearch_to_tsquery('english', ${filters.q})`,
      );
    }
    if (filters.session) conditions.push(tx`b.session_id = ${filters.session}`);
    if (filters.chamber) conditions.push(tx`b.chamber = ${filters.chamber}`);
    if (filters.status) conditions.push(tx`b.status = ${filters.status}`);
    if (filters.topic) conditions.push(tx`${filters.topic} = any(b.subjects)`);

    const where = conditions.reduce((acc, c) => tx`${acc} and ${c}`, tx`true`);
    const keywordRank = !filters.billNumber && filters.q;
    const order =
      filters.sort === "number"
        ? tx`b.session_id desc, b.bill_type, b.bill_number`
        : filters.sort === "relevance" && keywordRank
          ? tx`ts_rank(b.search, websearch_to_tsquery('english', ${filters.q})) desc, ${filedOrder(tx)}`
          : filters.sort === "recent"
            ? tx`b.last_action_date desc nulls last, ${filedOrder(tx)}`
            : filedOrder(tx);

    const offset = (filters.page - 1) * PAGE_SIZE;
    const bills = await tx<BillListItem[]>`
      select b.id, b.session_id, b.bill_type, b.bill_number, b.identifier, b.chamber, b.caption, b.status,
             b.status_date::text, b.last_action_text, b.last_action_date::text, b.last_synced_at,
             fd.filed_date::text as filed_date
      from bills b ${filedDateJoin(tx)} where ${where}
      order by ${order}
      limit ${PAGE_SIZE} offset ${offset}`;
    const [{ total }] = await tx<
      { total: number }[]
    >`select count(*)::int as total from bills b where ${where}`;
    return { bills, total };
  });
}

export type BillDetail = BillListItem & {
  caption_version: string | null;
  subjects: string[];
  companions: string | null;
  source_url: string;
  official_url: string;
  source_updated_at: Date | null;
  session_name: string;
  session_start_date: string | null;
  session_end_date: string | null;
  session_checked_at: Date | null;
  source_name: string;
  source_attribution: string | null;
  source_license_notes: string | null;
};

export type Sponsor = {
  display_name: string;
  role: string;
  chamber: string;
  party: string | null; // supplementary (Open States), for this bill's Legislature only
  district: string | null;
};
export type Action = {
  sequence: number;
  action_code: string | null;
  actor: string;
  action_date: string | null;
  description: string;
  comment: string | null;
};
export type CommitteeRow = {
  chamber: string;
  name: string;
  status: string | null;
  yeas: number | null;
  nays: number | null;
  present_not_voting: number | null;
  absent: number | null;
};
export type MemberVoteRecord = {
  voter_name: string;
  choice: string;
  party: string | null;
  district: string | null;
};
/** An official record vote. Counts and member votes are filled from the House Journal when available. */
export type FloorVote = {
  id: string;
  chamber: string;
  vote_date: string | null;
  motion: string | null;
  source_reference: string;
  yeas: number | null;
  nays: number | null;
  present_not_voting: number | null;
  absent: number | null;
  counts_source_id: string | null;
  source_url: string | null;
  records: MemberVoteRecord[];
};
export type Version = {
  id: string;
  version_code: string;
  description: string;
  ordinal: number;
  html_url: string | null;
  pdf_url: string | null;
  document_id: string | null;
  retrieved_at: Date | null;
  content_hash: string | null;
  /** Where the current text came from: the official HTML, or the official PDF when the HTML was a placeholder. */
  text_source: "html" | "pdf" | null;
  /** The official HTML for this version only says it isn't available yet; no PDF text could be used either. */
  placeholder: boolean;
  /** Snapshots of real official HTML text, so a later correction can be flagged. */
  snapshot_count: number;
};
export type FiscalNote = {
  version_code: string;
  description: string;
  html_url: string | null;
  pdf_url: string | null;
  retrieved_at: Date | null;
};
export type Summary = {
  id: string;
  version_code: string;
  version_description: string;
  reviewed_at: Date | null;
  content: unknown;
};

export type BillPage = {
  bill: BillDetail;
  sponsors: Sponsor[];
  actions: Action[];
  committees: CommitteeRow[];
  floorVotes: FloorVote[];
  versions: Version[];
  fiscalNotes: FiscalNote[];
  summaries: Summary[];
};

export async function getBill(
  session: string,
  billType: string,
  number: number,
): Promise<BillPage | null> {
  return asPublic(async (tx) => {
    const [bill] = await tx<BillDetail[]>`
      select b.id, b.session_id, b.bill_type, b.bill_number, b.identifier, b.chamber, b.caption, b.caption_version,
             b.status, b.status_date::text, b.last_action_text, b.last_action_date::text, b.last_synced_at,
             b.subjects, b.companions, b.source_url, b.official_url, b.source_updated_at,
             s.name as session_name, s.start_date::text as session_start_date, s.end_date::text as session_end_date,
             (select st.last_successful_at from sync_state st
               where st.session_id = b.session_id and st.source_id = 'tlc_ftp') as session_checked_at,
             d.name as source_name, d.attribution as source_attribution, d.license_notes as source_license_notes
      from bills b
      join legislative_sessions s on s.id = b.session_id
      join data_sources d on d.id = b.source_id
      where b.session_id = ${session} and b.bill_type = ${billType} and b.bill_number = ${number}`;
    if (!bill) return null;

    const legislature = Number(/^(\d{2,3})/.exec(session)?.[1] ?? 0);
    const [
      sponsors,
      actions,
      committees,
      floorVoteRows,
      versions,
      fiscalNotes,
      summaries,
      recordRows,
    ] = await Promise.all([
      tx<Sponsor[]>`
        select l.display_name, s.role, l.chamber, t.party, t.district
        from bill_sponsors s join legislators l on l.id = s.legislator_id
        left join legislator_terms t on t.legislator_id = l.id and t.legislature_number = ${legislature}
        where s.bill_id = ${bill.id} order by array_position(array['author','sponsor','coauthor','cosponsor'], s.role), s.position`,
      tx<Action[]>`
        select sequence, action_code, actor, action_date::text, description, comment
        from bill_actions where bill_id = ${bill.id} order by sequence`,
      tx<CommitteeRow[]>`
        select c.chamber, c.name, r.status, v.yeas, v.nays, v.present_not_voting, v.absent
        from bill_committee_referrals r join committees c on c.id = r.committee_id
        left join votes v on v.bill_id = r.bill_id and v.committee_id = c.id and v.vote_type = 'committee'
        where r.bill_id = ${bill.id} order by c.chamber = ${bill.chamber} desc`,
      tx<Omit<FloorVote, "records">[]>`
        select id, chamber, vote_date::text, motion, source_reference, yeas, nays, present_not_voting, absent,
               counts_source_id, source_url
        from votes
        where bill_id = ${bill.id} and vote_type = 'floor' and source_id = 'tlc_ftp'
        order by vote_date desc nulls last, nullif(regexp_replace(source_reference, '[^0-9]', '', 'g'), '')::int desc nulls last`,
      tx<Version[]>`
        select v.id, v.version_code, v.description, v.ordinal, v.html_url, v.pdf_url,
               d.id as document_id, d.retrieved_at, d.content_hash,
               case when d.id is null then null when d.source_url ilike '%.pdf' then 'pdf' else 'html' end as text_source,
               coalesce((length(d.plain_text) < 1000 and (d.plain_text ilike '%this version is not currently available%'
                 or d.plain_text ilike '%html and word versions of this bill are not available%'
                 or d.plain_text ilike '%please see the pdf for the content of this bill%')), false) as placeholder,
               (select count(*)::int from source_documents x
                 where x.bill_id = v.bill_id and x.doc_type = 'bill_text' and x.version_code = v.version_code
                   and x.source_url not ilike '%.pdf' and not (length(x.plain_text) < 1000 and (x.plain_text ilike '%this version is not currently available%'
                 or x.plain_text ilike '%html and word versions of this bill are not available%'
                 or x.plain_text ilike '%please see the pdf for the content of this bill%'))) as snapshot_count
        from bill_versions v
        left join source_documents d on d.bill_id = v.bill_id and d.doc_type = 'bill_text'
             and d.version_code = v.version_code and d.is_current
        where v.bill_id = ${bill.id} order by v.ordinal`,
      tx<FiscalNote[]>`
        select f.version_code, f.description, f.html_url, f.pdf_url, d.retrieved_at
        from fiscal_notes f left join source_documents d on d.id = f.source_document_id
        where f.bill_id = ${bill.id} order by f.first_seen_at, f.version_code`,
      // RLS returns only approved summaries to the public.
      tx<Summary[]>`
        select s.id, v.version_code, v.description as version_description, s.reviewed_at, s.content
        from ai_summaries s join bill_versions v on v.id = s.bill_version_id
        where s.bill_id = ${bill.id} order by v.ordinal desc`,
      // Member votes as printed in the official House Journal (names as printed; party and district per term).
      tx<(MemberVoteRecord & { vote_id: string })[]>`
        select r.vote_id, r.voter_name, r.choice, t.party, t.district
        from vote_records r join votes v on v.id = r.vote_id
        left join legislator_terms t on t.legislator_id = r.legislator_id and t.legislature_number = ${legislature}
        where v.bill_id = ${bill.id} and v.source_id = 'tlc_ftp' and r.source_id = 'tx_house_journal'
        order by r.voter_name`,
    ]);
    const floorVotes = floorVoteRows.map((vote) => ({
      ...vote,
      records: recordRows.filter((r) => r.vote_id === vote.id),
    }));
    return {
      bill,
      sponsors,
      actions,
      committees,
      floorVotes,
      versions,
      fiscalNotes,
      summaries,
    };
  });
}

export async function getDocumentText(
  documentId: string,
): Promise<string | null> {
  const rows = await asPublic(
    (tx) => tx<{ plain_text: string; placeholder: boolean }[]>`
      select plain_text, (length(source_documents.plain_text) < 1000 and (source_documents.plain_text ilike '%this version is not currently available%'
             or source_documents.plain_text ilike '%html and word versions of this bill are not available%'
             or source_documents.plain_text ilike '%please see the pdf for the content of this bill%')) as placeholder
      from source_documents where id = ${documentId}`,
  );
  // A placeholder file is not bill text.
  return rows[0] && !rows[0].placeholder ? rows[0].plain_text : null;
}

export async function getRecentlyUpdated(limit = 6): Promise<BillListItem[]> {
  return asPublic(
    (tx) => tx<BillListItem[]>`
      select id, session_id, bill_type, bill_number, identifier, chamber, caption, status, status_date::text,
             last_action_text, last_action_date::text, last_synced_at
      from bills order by last_action_date desc nulls last, bill_number limit ${limit}`,
  );
}

export async function getCounts(): Promise<{
  bills: number;
  documents: number;
  actions: number;
}> {
  return asPublic(async (tx) => {
    const [row] = await tx<
      { bills: number; documents: number; actions: number }[]
    >`
      select (select count(*)::int from bills) as bills,
             (select count(*)::int from source_documents) as documents,
             (select count(*)::int from bill_actions) as actions`;
    return row;
  });
}

export type FiledBill = BillListItem & { filed_date: string | null };

/** Bills by the date of their first official action (filing). */
export async function getRecentlyFiled(limit = 5): Promise<FiledBill[]> {
  return asPublic(
    (tx) => tx<FiledBill[]>`
      select b.id, b.session_id, b.bill_type, b.bill_number, b.identifier, b.chamber, b.caption, b.status,
             b.status_date::text, b.last_action_text, b.last_action_date::text, b.last_synced_at,
             fd.filed_date::text as filed_date
      from bills b ${filedDateJoin(tx)}
      where b.bill_type in ('HB', 'SB', 'HJR', 'SJR')
      order by ${filedOrder(tx)}
      limit ${limit}`,
  );
}

export type RecentAction = {
  session_id: string;
  bill_type: string;
  bill_number: number;
  identifier: string;
  action_date: string | null;
  actor: string;
  description: string;
};

/** The latest official actions across all stored bills, as recorded. */
export async function getRecentActions(limit = 8): Promise<RecentAction[]> {
  return asPublic(
    (tx) => tx<RecentAction[]>`
      select b.session_id, b.bill_type, b.bill_number, b.identifier, a.action_date::text, a.actor, a.description
      from bill_actions a join bills b on b.id = a.bill_id
      where a.action_date is not null
      order by a.action_date desc, a.sequence desc
      limit ${limit}`,
  );
}

/** Bills whose official history shows they became law. */
export async function getRecentlyEnacted(limit = 5): Promise<BillListItem[]> {
  return asPublic(
    (tx) => tx<BillListItem[]>`
      select id, session_id, bill_type, bill_number, identifier, chamber, caption, status, status_date::text,
             last_action_text, last_action_date::text, last_synced_at
      from bills where status in ('signed', 'became_law_without_signature')
      order by status_date desc nulls last, bill_number
      limit ${limit}`,
  );
}

export type BillPreview = {
  bill: BillListItem & {
    session_name: string;
    subjects: string[];
    filed_date: string | null;
    session_end_date: string | null;
    session_checked_at: Date | null;
  };
  authors: Sponsor[];
  actionCount: number;
  versionCount: number;
  /** The newest approved summary, if any (RLS returns only approved ones). */
  summary: Summary | null;
};

/** What the directory's record preview shows: a light subset of getBill. */
export async function getBillPreview(session: string, billType: string, number: number): Promise<BillPreview | null> {
  return asPublic(async (tx) => {
    const [bill] = await tx<BillPreview["bill"][]>`
      select b.id, b.session_id, b.bill_type, b.bill_number, b.identifier, b.chamber, b.caption, b.status,
             b.status_date::text, b.last_action_text, b.last_action_date::text, b.last_synced_at, b.subjects,
             s.name as session_name, fd.filed_date::text as filed_date, s.end_date::text as session_end_date,
             (select st.last_successful_at from sync_state st
               where st.session_id = b.session_id and st.source_id = 'tlc_ftp') as session_checked_at
      from bills b join legislative_sessions s on s.id = b.session_id ${filedDateJoin(tx)}
      where b.session_id = ${session} and b.bill_type = ${billType} and b.bill_number = ${number}`;
    if (!bill) return null;
    const legislature = Number(/^(\d{2,3})/.exec(session)?.[1] ?? 0);
    const [authors, [counts], [summary]] = await Promise.all([
      tx<Sponsor[]>`
        select l.display_name, s.role, l.chamber, t.party, t.district
        from bill_sponsors s join legislators l on l.id = s.legislator_id
        left join legislator_terms t on t.legislator_id = l.id and t.legislature_number = ${legislature}
        where s.bill_id = ${bill.id} and s.role in ('author', 'sponsor')
        order by array_position(array['author','sponsor'], s.role), s.position`,
      tx<{ actions: number; versions: number }[]>`
        select (select count(*)::int from bill_actions where bill_id = ${bill.id}) as actions,
               (select count(*)::int from bill_versions where bill_id = ${bill.id}) as versions`,
      tx<Summary[]>`
        select s.id, v.version_code, v.description as version_description, s.reviewed_at, s.content
        from ai_summaries s join bill_versions v on v.id = s.bill_version_id
        where s.bill_id = ${bill.id} order by v.ordinal desc limit 1`,
    ]);
    return { bill, authors, actionCount: counts.actions, versionCount: counts.versions, summary: summary ?? null };
  });
}
