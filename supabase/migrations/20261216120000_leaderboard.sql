-- Wer wird Ingenieur? – leaderboard with friends (phase 6)
--
-- Friends join without e-mail or password: the app signs them in with an anonymous Supabase
-- account in the background. They enter a nickname and the join code once. The database checks
-- the code, not the app.
--
-- Privacy: the learning state tables keep their row level security (own rows only). The
-- leaderboard is read through one function that returns nothing but nicknames and points.
--
-- Run this whole file once in the Supabase SQL editor, then set the join code (README,
-- "Bestenliste einrichten").

-- ---------------------------------------------------------------------------------------------
-- join code: one row, invisible for the app (row level security without any policy)
-- ---------------------------------------------------------------------------------------------

create table public.leaderboard_config (
  id boolean primary key default true check (id),
  -- the code protects the leaderboard: at least 6 characters (8 or more recommended)
  join_code text not null check (char_length(trim(join_code)) >= 6)
);

alter table public.leaderboard_config enable row level security;
revoke all on public.leaderboard_config from anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- members: nickname and the stats the app publishes (streak, % mastered per subject)
-- ---------------------------------------------------------------------------------------------

create table public.leaderboard_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  nickname text not null,
  joined_at timestamptz not null default now(),
  -- streak in learning days and the learning day it refers to (it counts only while recent)
  streak integer not null default 0 check (streak between 0 and 3650),
  streak_day date,
  -- { "<subjectId>": <percent mastered 0…100>, … }
  mastery jsonb not null default '{}'::jsonb check (jsonb_typeof(mastery) = 'object'),
  stats_at timestamptz
);

create unique index leaderboard_members_nickname on public.leaderboard_members (lower(nickname));

-- everything goes through the functions below
alter table public.leaderboard_members enable row level security;
revoke all on public.leaderboard_members from anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- helpers
-- ---------------------------------------------------------------------------------------------

create or replace function public.is_leaderboard_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.leaderboard_members where user_id = (select auth.uid()));
$$;

-- Accounts that may store their learning state without being in the leaderboard. For phase 6,
-- sign-ups have to be allowed again (anonymous sign-ins need it), which also allows strangers to
-- create an account with e-mail. Such accounts can store nothing unless they join with the code.
-- All accounts that exist when this file runs (Luca's) are trusted. A later account with e-mail
-- address is added with: insert into public.trusted_accounts (user_id)
--   select id from auth.users where email = '…';
create table public.trusted_accounts (
  user_id uuid primary key references auth.users (id) on delete cascade
);

alter table public.trusted_accounts enable row level security;
revoke all on public.trusted_accounts from anon, authenticated;

insert into public.trusted_accounts (user_id)
select id from auth.users where coalesce(is_anonymous, false) = false
on conflict do nothing;

create or replace function public.may_store_learning_state()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.trusted_accounts where user_id = (select auth.uid()))
    or exists (select 1 from public.leaderboard_members where user_id = (select auth.uid()));
$$;

-- nickname: 2–20 characters, letters (also ä ö ü ß), digits, space, dot, hyphen, underscore
create or replace function public.leaderboard_nickname_ok(p_nickname text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_nickname is not null
    and p_nickname = trim(p_nickname)
    and p_nickname ~ '^[A-Za-z0-9ÄÖÜäöüß ._-]{2,20}$';
$$;

-- the week of the league starts on Monday at 4:00 German time (like the learning day)
create or replace function public.league_week_start(p_at timestamptz default now())
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select (date_trunc('week', (p_at at time zone 'Europe/Berlin') - interval '4 hours') + interval '4 hours')
    at time zone 'Europe/Berlin';
$$;

-- the current learning day in Germany (ends at 4:00)
create or replace function public.league_today()
returns date
language sql
stable
set search_path = ''
as $$
  select ((now() at time zone 'Europe/Berlin') - interval '4 hours')::date;
$$;

-- plausibility: a Millionär round only pays one of the prizes of the ladder, every other round
-- pays difficulty × 100 € per correct answer; anything else does not count for the league
create or replace function public.plausible_round(p_mode text, p_score bigint)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when p_mode = 'millionaire' then p_score in (
      0, 50, 100, 200, 300, 500, 1000, 2000, 4000, 8000, 16000, 32000, 64000, 125000, 500000, 1000000)
    when p_mode in ('learn', 'exam', 'survival', 'weakness') then p_score between 0 and 250000 and p_score % 100 = 0
    else false
  end;
$$;

-- impossible scores are rejected outright (more than a million in one round)
alter table public.game_results
  add constraint game_results_score_range check (score between 0 and 1000000) not valid;

create index if not exists game_results_user_created on public.game_results (user_id, created_at);

-- ---------------------------------------------------------------------------------------------
-- friends may store their learning state only while they are in the leaderboard
-- (restrictive: applies in addition to "Own rows only"; reading and deleting stay allowed)
-- ---------------------------------------------------------------------------------------------

create policy "Guests only as leaderboard members" on public.card_progress
  as restrictive for all to authenticated
  using (true)
  with check ((select public.may_store_learning_state()));

create policy "Guests only as leaderboard members" on public.game_results
  as restrictive for all to authenticated
  using (true)
  with check ((select public.may_store_learning_state()));

create policy "Guests only as leaderboard members" on public.user_stats
  as restrictive for all to authenticated
  using (true)
  with check ((select public.may_store_learning_state()));

-- ---------------------------------------------------------------------------------------------
-- joining
-- ---------------------------------------------------------------------------------------------

-- called before the anonymous account is created, so a wrong code creates no account
-- returns 'ok', 'not_configured', 'invalid_code', 'invalid_nickname' or 'nickname_taken'
create or replace function public.leaderboard_check(p_code text, p_nickname text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_code text;
begin
  select join_code into v_code from public.leaderboard_config where id;
  if v_code is null then
    return 'not_configured';
  end if;
  if p_code is null or lower(trim(p_code)) <> lower(trim(v_code)) then
    return 'invalid_code';
  end if;
  if not public.leaderboard_nickname_ok(p_nickname) then
    return 'invalid_nickname';
  end if;
  if exists (
    select 1 from public.leaderboard_members
    where lower(nickname) = lower(p_nickname) and user_id is distinct from (select auth.uid())
  ) then
    return 'nickname_taken';
  end if;
  return 'ok';
end;
$$;

create or replace function public.join_leaderboard(p_code text, p_nickname text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_check text;
begin
  if (select auth.uid()) is null then
    raise exception 'not_signed_in';
  end if;
  v_check := public.leaderboard_check(p_code, p_nickname);
  if v_check <> 'ok' then
    raise exception '%', v_check;
  end if;
  insert into public.leaderboard_members (user_id, nickname)
  values ((select auth.uid()), p_nickname)
  on conflict (user_id) do update set nickname = excluded.nickname;
exception
  when unique_violation then
    raise exception 'nickname_taken';
end;
$$;

create or replace function public.set_leaderboard_nickname(p_nickname text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_leaderboard_member() then
    raise exception 'not_member';
  end if;
  if not public.leaderboard_nickname_ok(p_nickname) then
    raise exception 'invalid_nickname';
  end if;
  update public.leaderboard_members set nickname = p_nickname where user_id = (select auth.uid());
exception
  when unique_violation then
    raise exception 'nickname_taken';
end;
$$;

-- for Luca's account (with e-mail and password); friends leave by deleting their guest account
create or replace function public.leave_leaderboard()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.leaderboard_members where user_id = (select auth.uid());
$$;

-- ---------------------------------------------------------------------------------------------
-- stats published by the app after each round; returns false if not a member
-- ---------------------------------------------------------------------------------------------

create or replace function public.publish_leaderboard_stats(p_streak integer, p_streak_day date, p_mastery jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_clean jsonb := '{}'::jsonb;
  v_key text;
  v_value jsonb;
begin
  if p_streak is null or p_streak not between 0 and 3650 then
    raise exception 'invalid_stats';
  end if;
  if p_mastery is not null and jsonb_typeof(p_mastery) = 'object' then
    for v_key, v_value in select * from jsonb_each(p_mastery) loop
      if char_length(v_key) <= 40 and jsonb_typeof(v_value) = 'number'
        and (v_value::text)::numeric between 0 and 100 then
        v_clean := v_clean || jsonb_build_object(v_key, round((v_value::text)::numeric));
      end if;
    end loop;
  end if;
  update public.leaderboard_members
  set streak = p_streak, streak_day = p_streak_day, mastery = v_clean, stats_at = now()
  where user_id = (select auth.uid());
  return found;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- the leaderboard: only nicknames and points, only for members
-- ---------------------------------------------------------------------------------------------

create or replace function public.leaderboard()
returns table (nickname text, is_me boolean, week_points bigint, streak integer, mastery jsonb)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_week_start timestamptz := public.league_week_start(now());
  v_today date := public.league_today();
begin
  -- not a member: an empty list (the app then offers to join)
  if not public.is_leaderboard_member() then
    return;
  end if;
  return query
  select
    m.nickname,
    m.user_id = (select auth.uid()),
    coalesce((
      select sum(g.score)
      from public.game_results g
      where g.user_id = m.user_id
        and g.created_at >= v_week_start
        and g.created_at < now() + interval '1 day'
        and public.plausible_round(g.mode, g.score)
    ), 0)::bigint,
    -- a streak only counts if it was still alive yesterday
    case when m.streak_day >= v_today - 1 then m.streak else 0 end,
    -- % mastered is shown while the member was active in the last four weeks
    case when m.stats_at > now() - interval '28 days' then m.mastery else '{}'::jsonb end
  from public.leaderboard_members m;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- delete my account with all data (cascades to every table)
-- ---------------------------------------------------------------------------------------------

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'not_signed_in';
  end if;
  delete from auth.users where id = (select auth.uid());
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- privileges: helpers are internal; the app may call only these functions
-- ---------------------------------------------------------------------------------------------

revoke all on function public.is_leaderboard_member() from public, anon, authenticated;
revoke all on function public.may_store_learning_state() from public, anon;
grant execute on function public.may_store_learning_state() to authenticated;
revoke all on function public.leaderboard_nickname_ok(text) from public, anon, authenticated;
revoke all on function public.league_week_start(timestamptz) from public, anon, authenticated;
revoke all on function public.league_today() from public, anon, authenticated;
revoke all on function public.plausible_round(text, bigint) from public, anon, authenticated;

revoke all on function public.leaderboard_check(text, text) from public;
grant execute on function public.leaderboard_check(text, text) to anon, authenticated;

revoke all on function public.join_leaderboard(text, text) from public, anon;
revoke all on function public.set_leaderboard_nickname(text) from public, anon;
revoke all on function public.leave_leaderboard() from public, anon;
revoke all on function public.publish_leaderboard_stats(integer, date, jsonb) from public, anon;
revoke all on function public.leaderboard() from public, anon;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.join_leaderboard(text, text) to authenticated;
grant execute on function public.set_leaderboard_nickname(text) to authenticated;
grant execute on function public.leave_leaderboard() to authenticated;
grant execute on function public.publish_leaderboard_stats(integer, date, jsonb) to authenticated;
grant execute on function public.leaderboard() to authenticated;
grant execute on function public.delete_my_account() to authenticated;
