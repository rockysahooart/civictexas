-- Supplementary member details and member-level floor votes.
--
-- Official TLC records give only member names. Party and district come from
-- Open States (CC0) and are stored per legislative term, so a member's details
-- for one Legislature are never shown on another Legislature's bills.
-- Member-level floor votes also come from Open States, which compiles them
-- from the House and Senate journals. Every row records its source.

update public.data_sources
   set name = 'Open States',
       homepage_url = 'https://openstates.org/',
       attribution = 'Supplementary data from Open States (openstates.org), compiled from official records.',
       license_notes = 'Legislator data is CC0 (github.com/openstates/people). Not an official record; the Texas Legislature''s records and journals are authoritative.'
 where id = 'open_states';

create table public.legislator_terms (
  id                 uuid primary key default gen_random_uuid(),
  legislator_id      uuid not null references public.legislators(id) on delete cascade,
  legislature_number integer not null check (legislature_number > 0),
  chamber            text not null check (chamber in ('house', 'senate')),
  district           text,
  party              text,
  full_name          text,
  source_id          text not null references public.data_sources(id),
  source_ref         text not null,            -- e.g. ocd-person/... id
  updated_at         timestamptz not null default now(),
  unique (legislator_id, legislature_number)
);
create index legislator_terms_source_ref_idx on public.legislator_terms (source_ref, legislature_number);
create trigger legislator_terms_updated_at before update on public.legislator_terms
  for each row execute function public.set_updated_at();

-- Floor votes: who supplied the counts.
alter table public.votes add column counts_source_id text references public.data_sources(id);
alter table public.votes add column result text;

-- Member votes: allow voters that could not be matched to a known member,
-- and record the source of each row.
alter table public.vote_records drop constraint vote_records_pkey;
alter table public.vote_records add column id uuid not null default gen_random_uuid() primary key;
alter table public.vote_records alter column legislator_id drop not null;
alter table public.vote_records add column voter_name text not null default '';
alter table public.vote_records add column source_id text not null default 'open_states' references public.data_sources(id);
alter table public.vote_records drop constraint vote_records_choice_check;
alter table public.vote_records add constraint vote_records_choice_check
  check (choice in ('yea', 'nay', 'present_not_voting', 'absent', 'excused', 'other'));
create unique index vote_records_vote_voter on public.vote_records (vote_id, voter_name);

alter table public.legislator_terms enable row level security;
create policy "public read" on public.legislator_terms for select to anon, authenticated using (true);
grant select on public.legislator_terms to anon, authenticated;

grant select, insert, update, delete on public.legislator_terms to civictexas_ingest;

-- Enrichment runs are logged in sync_runs alongside official syncs.
alter table public.sync_runs drop constraint sync_runs_mode_check;
alter table public.sync_runs add constraint sync_runs_mode_check
  check (mode in ('full', 'incremental', 'sample', 'members', 'votes'));
