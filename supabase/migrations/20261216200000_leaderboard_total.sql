-- Wer wird Ingenieur? – all-time ranking for the leaderboard ("Gesamt")
--
-- Adds total_points to public.leaderboard(): every point since the start of the league week in
-- which the member joined (decision by Luca, December 2026: count from joining, and the points
-- already in the weekly league stay). Unlike the weekly league it never starts over.
--
-- Run this whole file once in the Supabase SQL editor after 20261216120000_leaderboard.sql
-- (README, "Gesamtwertung einrichten"). Running it again does no harm. No data is changed.

-- the result gets a new column, so the function has to be dropped and created again
drop function if exists public.leaderboard();

create function public.leaderboard()
returns table (
  nickname text,
  is_me boolean,
  week_points bigint,
  total_points bigint,
  streak integer,
  mastery jsonb
)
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
    -- all-time: from Monday 4:00 of the week the member joined, so it always includes the week
    coalesce((
      select sum(g.score)
      from public.game_results g
      where g.user_id = m.user_id
        and g.created_at >= public.league_week_start(m.joined_at)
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

-- privileges as before: only signed-in accounts (and the function itself checks membership)
revoke all on function public.leaderboard() from public, anon;
grant execute on function public.leaderboard() to authenticated;

-- the app sees the new column right away
notify pgrst, 'reload schema';
