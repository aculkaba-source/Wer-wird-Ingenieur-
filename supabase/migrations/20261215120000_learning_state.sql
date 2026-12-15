-- Wer wird Ingenieur? – learning state for the sync between devices (phase 3)
--
-- Only the learning state is stored here; the questions stay static files in the repository.
-- Every table is protected by Row Level Security: a user reads and writes only rows with
-- user_id = auth.uid().
--
-- Conflicts are resolved per row: the row with the newest updated_at wins (set by the device
-- that made the change). synced_at is set by the server and lets devices fetch only what
-- changed since their last sync.

-- ---------------------------------------------------------------------------------------------
-- helper triggers
-- ---------------------------------------------------------------------------------------------

-- on insert: the server decides when a row was synced
create or replace function public.set_synced_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.synced_at := clock_timestamp();
  return new;
end;
$$;

-- on update: keep the stored row if it is at least as new as the incoming one
-- (returning null skips the update, also inside "insert … on conflict do update")
create or replace function public.keep_newest()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.updated_at <= old.updated_at then
    return null;
  end if;
  new.synced_at := clock_timestamp();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- card_progress: card box (Leitner) and statistics per question
-- ---------------------------------------------------------------------------------------------

create table public.card_progress (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  question_id text not null,
  subject_id text not null,
  box smallint not null default 0 check (box between 0 and 5),
  due_date date,
  introduced_on date,
  correct_count integer not null default 0 check (correct_count >= 0),
  wrong_count integer not null default 0 check (wrong_count >= 0),
  last_answered_at timestamptz,
  updated_at timestamptz not null,
  synced_at timestamptz not null default clock_timestamp(),
  primary key (user_id, question_id)
);

create index card_progress_user_synced on public.card_progress (user_id, synced_at);

-- ---------------------------------------------------------------------------------------------
-- game_results: one row per round; the account balance (Konto) is the sum of all scores
-- ---------------------------------------------------------------------------------------------

create table public.game_results (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  mode text not null,
  subject_id text not null,
  score bigint not null default 0,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  synced_at timestamptz not null default clock_timestamp(),
  primary key (user_id, id)
);

create index game_results_user_synced on public.game_results (user_id, synced_at);

-- ---------------------------------------------------------------------------------------------
-- user_stats: settings now, streak, highscores and badges from phase 4
-- ---------------------------------------------------------------------------------------------

create table public.user_stats (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  streak integer not null default 0,
  last_active_date date,
  highscores jsonb not null default '{}'::jsonb,
  badges jsonb not null default '[]'::jsonb,
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null,
  synced_at timestamptz not null default clock_timestamp()
);

create index user_stats_user_synced on public.user_stats (user_id, synced_at);

-- ---------------------------------------------------------------------------------------------
-- triggers, row level security and privileges
-- ---------------------------------------------------------------------------------------------

create trigger set_synced_at before insert on public.card_progress
  for each row execute function public.set_synced_at();
create trigger keep_newest before update on public.card_progress
  for each row execute function public.keep_newest();

create trigger set_synced_at before insert on public.game_results
  for each row execute function public.set_synced_at();
create trigger keep_newest before update on public.game_results
  for each row execute function public.keep_newest();

create trigger set_synced_at before insert on public.user_stats
  for each row execute function public.set_synced_at();
create trigger keep_newest before update on public.user_stats
  for each row execute function public.keep_newest();

alter table public.card_progress enable row level security;
alter table public.game_results enable row level security;
alter table public.user_stats enable row level security;

create policy "Own rows only" on public.card_progress
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Own rows only" on public.game_results
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Own rows only" on public.user_stats
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- signed-in users only; the anonymous role gets nothing
revoke all on public.card_progress, public.game_results, public.user_stats from anon;
grant select, insert, update, delete on public.card_progress, public.game_results, public.user_stats
  to authenticated;

-- ---------------------------------------------------------------------------------------------
-- ping(): a light query for the keep-alive GitHub Action (free projects pause after a week
-- without database activity). It reads no data.
-- ---------------------------------------------------------------------------------------------

create or replace function public.ping()
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select now();
$$;

revoke all on function public.ping() from public;
grant execute on function public.ping() to anon, authenticated;

-- the trigger functions are not meant to be called through the API
revoke all on function public.set_synced_at() from public, anon, authenticated;
revoke all on function public.keep_newest() from public, anon, authenticated;
