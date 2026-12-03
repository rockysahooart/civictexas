-- Member-level House floor votes from the official House Journal.
--
-- The official bill history (TLC) references each House record vote ("RV#303")
-- without counts. The House Journal prints the counts and every member's vote
-- by name. Journal counts are written onto the official record-vote row;
-- member votes go into vote_records with this source. Nothing else changes.

insert into public.data_sources (id, name, homepage_url, is_authoritative, attribution, license_notes) values
  ('tx_house_journal',
   'Journal of the House of Representatives of Texas',
   'https://journals.house.texas.gov/',
   true,
   'Source: Texas House Journal (journals.house.texas.gov).',
   'Official public record of House proceedings, including record votes by member.')
on conflict (id) do nothing;

-- The journal page a vote's counts and member list were taken from.
alter table public.votes add column source_url text;

alter table public.sync_runs drop constraint sync_runs_mode_check;
alter table public.sync_runs add constraint sync_runs_mode_check
  check (mode in ('full', 'incremental', 'sample', 'members', 'votes', 'journal_votes'));
