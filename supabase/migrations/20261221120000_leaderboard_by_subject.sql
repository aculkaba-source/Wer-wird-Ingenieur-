-- Wer wird Ingenieur? – leaderboard per subject and for the Millionär across all subjects
--
-- Adds two columns to public.leaderboard(): the points of the week and the all-time points, each
-- split by the subject of the round, e.g. { "statik": 16500, "bwl": 3000, "alle": 1000000 }.
-- "alle" is the Millionär with questions from all subjects. Every stored round already carries its
-- subject, so all points won so far are assigned to the right category (decision by Luca,
-- December 2026). Together the parts make up week_points and total_points. Nothing else changes.
--
-- Run this whole file once in the Supabase SQL editor after 20261216200000_leaderboard_total.sql
-- (README, "Wertung nach Fächern einrichten"). Running it again does no harm. No data is changed.

-- the result gets new columns, so the function has to be dropped and created again
drop function if exists public.leaderboard();

create function public.leaderboard()
returns table (
  nickname text,
  is_me boolean,
  week_points bigint,
  total_points bigint,
  week_by_subject jsonb,
  total_by_subject jsonb,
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
    coalesce(s.week_by_subject, '{}'::jsonb),
    coalesce(s.total_by_subject, '{}'::jsonb),
    -- a streak only counts if it was still alive yesterday
    case when m.streak_day >= v_today - 1 then m.streak else 0 end,
    -- % mastered is shown while the member was active in the last four weeks
    case when m.stats_at > now() - interval '28 days' then m.mastery else '{}'::jsonb end
  from public.leaderboard_members m
  -- the same rounds as above, summed per subject (the app only writes short ids like "statik")
  left join lateral (
    select
      jsonb_object_agg(p.subject_id, p.week) filter (where p.week > 0) as week_by_subject,
      jsonb_object_agg(p.subject_id, p.total) filter (where p.total > 0) as total_by_subject
    from (
      select
        g.subject_id,
        coalesce(sum(g.score) filter (where g.created_at >= v_week_start), 0) as week,
        sum(g.score) as total
      from public.game_results g
      where g.user_id = m.user_id
        and g.created_at >= public.league_week_start(m.joined_at)
        and g.created_at < now() + interval '1 day'
        and public.plausible_round(g.mode, g.score)
        and g.subject_id ~ '^[a-z0-9_-]{1,40}$'
      group by g.subject_id
    ) p
  ) s on true;
end;
$$;

-- privileges as before: only signed-in accounts (and the function itself checks membership)
revoke all on function public.leaderboard() from public, anon;
grant execute on function public.leaderboard() to authenticated;

-- the app sees the new columns right away
notify pgrst, 'reload schema';
