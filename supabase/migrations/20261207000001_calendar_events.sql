-- Calendar events from official notices that bill histories don't carry.
--
-- Until now the calendar was built only from bill histories ("Scheduled for public hearing"), session dates and
-- dates set by law. Three official sources add what was missing (docs/calendar.md):
--   - Committee meeting notices posted on Texas Legislature Online (House, Senate and joint committees), including
--     interim hearings, with their time, room, agenda, cancellations and how to take part.
--   - Sunset Advisory Commission meetings, from the Commission's own meetings page.
--   - Enacted laws' effective dates, from the Texas Legislative Council's session reports (TLC FTP), for laws
--     whose bills aren't otherwise synced.
-- One additive table, read by the public like every other legislative table and written only by the ingestion
-- role. Nothing existing changes except the list of sync run modes.

insert into public.data_sources (id, name, homepage_url, is_authoritative, attribution, license_notes) values
  ('tlo_committee_notices',
   'Texas Legislature Online: committee meeting notices',
   'https://capitol.texas.gov/Committees/Committees.aspx',
   true,
   'Source: Texas Legislature Online (capitol.texas.gov).',
   'Official public notices of House, Senate and joint committee meetings.'),
  ('tx_sunset',
   'Texas Sunset Advisory Commission',
   'https://www.sunset.texas.gov/sunset-commission-meetings',
   true,
   'Source: Texas Sunset Advisory Commission (sunset.texas.gov).',
   'Official meeting schedule, agendas and public input deadlines of the Sunset Advisory Commission.'),
  ('tlc_ftp_reports',
   'Texas Legislative Council: session reports',
   'ftp://ftp.legis.state.tx.us/bills/',
   true,
   'Source: Texas Legislative Council bulk files (ftp.legis.state.tx.us).',
   'Official reports of bills signed or filed without signature, with each law''s effective date.')
on conflict (id) do nothing;

create table public.calendar_events (
  id            text primary key,          -- the source's own key: a notice's file name, "sunset-2026-12-15", "laws-89R-2027-01-01"
  source_id     text not null references public.data_sources(id),
  kind          text not null check (kind in ('hearing', 'sunset', 'effective')),
  session_id    text references public.legislative_sessions(id),
  chamber       text check (chamber in ('house', 'senate', 'joint')),
  body          text not null,             -- who meets: "House Committee on State Affairs", "Sunset Advisory Commission"
  meeting       text,                      -- "Public hearing", "Formal meeting", "Public comment deadline"
  starts_on     date not null,             -- a Texas date
  starts_at     time,                      -- Texas time, when the notice gives one
  time_note     text,                      -- "or upon final adjournment"
  status        text not null default 'scheduled'
                check (status in ('scheduled', 'revised', 'rescheduled', 'cancelled', 'tentative', 'conditional')),
  status_note   text,                      -- the source's own words for a status ("Meeting on December 16 ONLY if ...")
  location      text,
  chair         text,
  agenda        jsonb not null default '[]',  -- ["paragraph", ...] as the notice gives them
  bills         jsonb not null default '[]',  -- [{"session_id", "identifier", "caption"?}]
  participation jsonb not null default '[]',  -- [{"label", "url"?, "text"?}]
  documents     jsonb not null default '[]',  -- [{"label", "url"}]
  source_url    text not null,
  content_hash  text not null,
  first_seen_at timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  last_seen_at  timestamptz not null default now()
);
create index calendar_events_date_idx on public.calendar_events (starts_on);

alter table public.calendar_events enable row level security;
create policy "public read" on public.calendar_events for select to anon, authenticated using (true);
grant select on public.calendar_events to anon, authenticated;
grant select, insert, update on public.calendar_events to civictexas_ingest;

-- Calendar checks are recorded as sync runs of their own sources (no session), so their freshness can be shown.
alter table public.sync_runs drop constraint sync_runs_mode_check;
alter table public.sync_runs add constraint sync_runs_mode_check
  check (mode in ('full', 'incremental', 'sample', 'members', 'votes', 'journal_votes', 'calendar'));
