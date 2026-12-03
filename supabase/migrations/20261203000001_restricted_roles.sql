-- Restricted database roles for the application.
--
-- civictexas_ingest: used by the sync job. Can write legislative and sync
--   tables only. BYPASSRLS because those tables have no write policies for
--   public roles; table grants still limit it to these tables.
-- civictexas_web: used by the web app. Has no privileges of its own. It can
--   only switch to the public `anon` role, so it sees exactly what RLS allows
--   anonymous visitors to see, and can file content reports.
--
-- Roles are created without LOGIN or passwords. scripts/create_prod_credentials.py
-- enables login with generated passwords that are never committed.

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'civictexas_ingest') then
    create role civictexas_ingest nologin noinherit bypassrls;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'civictexas_web') then
    create role civictexas_web nologin noinherit;
  end if;
end $$;

grant anon to civictexas_web;

grant usage on schema public to civictexas_ingest;
grant select on public.data_sources to civictexas_ingest;
grant select, insert on public.legislative_sessions to civictexas_ingest;
grant select, insert, update, delete on
  public.bills, public.legislators, public.bill_sponsors, public.committees,
  public.bill_committee_referrals, public.bill_actions, public.votes, public.vote_records,
  public.bill_versions, public.fiscal_notes, public.sync_runs, public.sync_state
  to civictexas_ingest;
-- Snapshots are append-only apart from the is_current flag.
grant select, insert on public.source_documents to civictexas_ingest;
grant update (is_current) on public.source_documents to civictexas_ingest;
-- The supersede trigger withdraws summaries of outdated text.
grant select on public.ai_summaries to civictexas_ingest;
grant update (review_status) on public.ai_summaries to civictexas_ingest;
