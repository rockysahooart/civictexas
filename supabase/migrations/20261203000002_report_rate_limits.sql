-- Abuse protection for anonymous error reports.
--
-- Reports are filed only through submit_content_report(), which enforces rate
-- limits and checks that the reported record exists. Direct inserts are
-- revoked for public roles, so the limits also apply to Supabase's public
-- REST API, not just the web app.
--
-- submitter_hash is a daily-rotating hash of the submitter's IP address made
-- by the web app (never the raw IP), so reports cannot be linked across days.

alter table public.content_reports add column if not exists submitter_hash text
  check (submitter_hash is null or submitter_hash ~ '^[0-9a-f]{16,64}$');
create index if not exists content_reports_created_idx on public.content_reports (created_at);
create index if not exists content_reports_submitter_idx on public.content_reports (submitter_hash, created_at);

drop policy if exists "anyone can report" on public.content_reports;
revoke insert on public.content_reports from anon, authenticated;

create or replace function public.submit_content_report(
  p_target_type text, p_target_id uuid, p_reason text, p_details text, p_submitter_hash text
) returns text
language plpgsql security definer set search_path = public as $$
declare
  per_submitter_hour constant int := 5;
  per_target_day     constant int := 20;
  global_hour        constant int := 200;
begin
  if p_target_type not in ('ai_summary', 'bill_data')
     or p_reason not in ('inaccurate', 'misleading', 'missing_information', 'biased', 'other')
     or p_details is null or char_length(btrim(p_details)) not between 10 and 2000
     or p_submitter_hash is null or p_submitter_hash !~ '^[0-9a-f]{16,64}$' then
    return 'invalid';
  end if;
  if (p_target_type = 'bill_data' and not exists (select 1 from bills where id = p_target_id))
     or (p_target_type = 'ai_summary' and not exists (
           select 1 from ai_summaries where id = p_target_id and review_status = 'approved')) then
    return 'invalid';
  end if;
  if (select count(*) from content_reports
       where submitter_hash = p_submitter_hash and created_at > now() - interval '1 hour') >= per_submitter_hour
     or (select count(*) from content_reports
       where target_id = p_target_id and created_at > now() - interval '1 day') >= per_target_day
     or (select count(*) from content_reports where created_at > now() - interval '1 hour') >= global_hour then
    return 'rate_limited';
  end if;
  insert into content_reports (reporter_id, target_type, target_id, reason, details, submitter_hash)
  values (auth.uid(), p_target_type, p_target_id, p_reason, btrim(p_details), p_submitter_hash);
  return 'ok';
end;
$$;

revoke all on function public.submit_content_report(text, uuid, text, text, text) from public;
grant execute on function public.submit_content_report(text, uuid, text, text, text) to anon, authenticated;
