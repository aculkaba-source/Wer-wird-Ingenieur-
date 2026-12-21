/**
 * Runs the Supabase migrations in a real Postgres (PGlite, in memory) with a small stand-in for
 * Supabase's auth schema, and checks row level security, the join code and the leaderboard.
 */
import { PGlite } from '@electric-sql/pglite'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'

const MIGRATIONS = join(import.meta.dirname, '..', 'supabase', 'migrations')

// what Supabase provides before any migration runs
const SUPABASE_STUB = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (
    id uuid primary key,
    email text,
    is_anonymous boolean not null default false,
    created_at timestamptz not null default now()
  );
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create function auth.jwt() returns jsonb language sql stable as
    $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
  grant usage on schema auth, public to anon, authenticated;
  grant execute on all functions in schema auth to anon, authenticated;
  -- Supabase grants new tables and functions in public to the API roles by default
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
`

const LUCA = '00000000-0000-4000-8000-000000000001'
const FRIEND = '00000000-0000-4000-8000-000000000002'
const STRANGER = '00000000-0000-4000-8000-000000000003'
const FRIEND2 = '00000000-0000-4000-8000-000000000004'

let db: PGlite

/** Runs SQL as a signed-in user (or anon), like a request through the Supabase API. */
async function as<T>(user: string | null, anonymous: boolean, sql: string, params: unknown[] = []): Promise<T[]> {
  await db.exec('reset role')
  await db.query(`select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claims', $2, false)`, [
    user ?? '',
    user ? JSON.stringify({ sub: user, role: 'authenticated', is_anonymous: anonymous }) : '',
  ])
  await db.exec(user ? 'set role authenticated' : 'set role anon')
  try {
    const result = await db.query<T>(sql, params)
    return result.rows
  } finally {
    await db.exec('reset role')
  }
}

const luca = <T>(sql: string, params?: unknown[]) => as<T>(LUCA, false, sql, params)
const friend = <T>(sql: string, params?: unknown[]) => as<T>(FRIEND, true, sql, params)

const insertRound = (
  id: string,
  mode: string,
  score: number,
  createdAt = new Date().toISOString(),
  subjectId = 'demo',
) =>
  `insert into public.game_results (id, mode, subject_id, score, created_at, updated_at)
   values ('${id}', '${mode}', '${subjectId}', ${score}, '${createdAt}', now())`

beforeAll(async () => {
  db = new PGlite()
  await db.exec(SUPABASE_STUB)
  // Luca's account exists before phase 6
  await db.query(`insert into auth.users (id, email) values ($1, 'luca@example.org')`, [LUCA])
  for (const file of readdirSync(MIGRATIONS)
    .filter((f) => f.endsWith('.sql'))
    .sort()) {
    await db.exec(readFileSync(join(MIGRATIONS, file), 'utf8'))
  }
  // accounts created after the migration
  await db.query(`insert into auth.users (id, is_anonymous) values ($1, true), ($2, true)`, [FRIEND, FRIEND2])
  await db.query(`insert into auth.users (id, email) values ($1, 'fremd@example.org')`, [STRANGER])
})

describe('learning state', () => {
  it('lets Luca store rounds without joining the leaderboard', async () => {
    await luca(insertRound('luca-1', 'learn', 1500))
    expect(await luca(`select id from public.game_results`)).toEqual([{ id: 'luca-1' }])
  })

  it('keeps other users away from Luca’s rows', async () => {
    expect(await friend(`select id from public.game_results`)).toEqual([])
  })

  it('stores nothing for guests and new e-mail accounts before they join', async () => {
    await expect(friend(insertRound('friend-0', 'learn', 100))).rejects.toThrow(/row-level security/)
    await expect(as(STRANGER, false, insertRound('x-0', 'learn', 100))).rejects.toThrow(/row-level security/)
  })

  it('rejects impossible scores', async () => {
    await expect(luca(insertRound('luca-big', 'millionaire', 2_000_000))).rejects.toThrow(/game_results_score_range/)
  })
})

describe('joining', () => {
  it('needs a join code set by Luca', async () => {
    expect(await as(null, false, `select public.leaderboard_check('abc', 'Max') as r`)).toEqual([
      { r: 'not_configured' },
    ])
    // too short to be safe from guessing
    await expect(db.exec(`insert into public.leaderboard_config (join_code) values ('abc12')`)).rejects.toThrow(
      /check constraint/,
    )
    await db.exec(`insert into public.leaderboard_config (join_code) values ('Statik-2026')`)
  })

  it('checks the code and the nickname before an account is created', async () => {
    const check = async (code: string, nickname: string) =>
      (await as<{ r: string }>(null, false, `select public.leaderboard_check($1, $2) as r`, [code, nickname]))[0].r
    expect(await check('falsch', 'Max')).toBe('invalid_code')
    expect(await check(' statik-2026 ', 'Max')).toBe('ok')
    expect(await check('Statik-2026', 'M')).toBe('invalid_nickname')
    expect(await check('Statik-2026', 'Max<script>')).toBe('invalid_nickname')
    expect(await check('Statik-2026', ' Max')).toBe('invalid_nickname')
    expect(await check('Statik-2026', 'Jörg_ß 2')).toBe('ok')
  })

  it('does not let the app read the code or the member table', async () => {
    await expect(as(null, false, `select * from public.leaderboard_config`)).rejects.toThrow(/permission denied/)
    await expect(friend(`select * from public.leaderboard_config`)).rejects.toThrow(/permission denied/)
    await expect(friend(`select * from public.leaderboard_members`)).rejects.toThrow(/permission denied/)
    await expect(as(null, false, `select public.join_leaderboard('Statik-2026', 'Anon')`)).rejects.toThrow(
      /permission denied/,
    )
  })

  it('lets a guest join with the code and then store rounds', async () => {
    await expect(friend(`select public.join_leaderboard('falsch', 'Max')`)).rejects.toThrow(/invalid_code/)
    await friend(`select public.join_leaderboard('Statik-2026', 'Max')`)
    await friend(insertRound('friend-1', 'millionaire', 32000))
    expect(await friend(`select id from public.game_results`)).toEqual([{ id: 'friend-1' }])
  })

  it('keeps nicknames unique, ignoring case', async () => {
    await luca(`select public.join_leaderboard('Statik-2026', 'Luca')`)
    await expect(as(FRIEND2, true, `select public.join_leaderboard('Statik-2026', 'max')`)).rejects.toThrow(
      /nickname_taken/,
    )
    await expect(luca(`select public.set_leaderboard_nickname('MAX')`)).rejects.toThrow(/nickname_taken/)
    await luca(`select public.set_leaderboard_nickname('Luca L.')`)
    await luca(`select public.set_leaderboard_nickname('Luca')`)
  })
})

interface Row {
  nickname: string
  is_me: boolean
  week_points: string | number
  total_points: string | number
  week_by_subject: Record<string, number>
  total_by_subject: Record<string, number>
  streak: number
  mastery: Record<string, number>
}

describe('leaderboard', () => {
  it('is only visible for members', async () => {
    expect(await as(FRIEND2, true, `select * from public.leaderboard()`)).toEqual([])
    // also after the all-time migration created the function again (Supabase grants new functions to anon)
    await expect(as(null, false, `select * from public.leaderboard()`)).rejects.toThrow(/permission denied/)
  })

  it('shows nicknames and this week’s plausible points only', async () => {
    await luca(insertRound('luca-2', 'millionaire', 12345)) // not a prize of the ladder: ignored
    await luca(insertRound('luca-3', 'exam', 1950)) // not a multiple of 100: ignored
    await luca(insertRound('luca-old', 'learn', 9000, '2020-01-06T10:00:00Z')) // an old week
    await luca(insertRound('luca-future', 'learn', 9000, '2100-01-01T10:00:00Z'))
    await luca(insertRound('badge:first-round', 'badge', 0))
    const rows = await friend<Row>(`select * from public.leaderboard() order by week_points desc`)
    expect(rows.map((r) => [r.nickname, Number(r.week_points), r.is_me])).toEqual([
      ['Max', 32000, true],
      ['Luca', 1500, false],
    ])
    expect(Object.keys(rows[0]).sort()).toEqual([
      'is_me',
      'mastery',
      'nickname',
      'streak',
      'total_by_subject',
      'total_points',
      'week_by_subject',
      'week_points',
    ])
    // both joined this week: the all-time ranking has the same points (the round from 2020 does not count)
    expect(rows.map((r) => [r.nickname, Number(r.total_points)])).toEqual([
      ['Max', 32000],
      ['Luca', 1500],
    ])
  })

  it('keeps every point since the week of joining in the all-time ranking', async () => {
    const weekStart = (
      await db.query<{ e: number }>(`select extract(epoch from public.league_week_start(now()))::float8 as e`)
    ).rows[0].e
    const daysBefore = (days: number) => new Date((weekStart - days * 86400) * 1000).toISOString()
    // Max joined on a Thursday two weeks ago
    await db.query(`update public.leaderboard_members set joined_at = $2 where user_id = $1`, [FRIEND, daysBefore(11)])
    await friend(insertRound('friend-join-week', 'millionaire', 64000, daysBefore(13))) // Tuesday of that week
    await friend(insertRound('friend-last-week', 'learn', 2500, daysBefore(3)))
    await friend(insertRound('friend-before', 'millionaire', 125000, daysBefore(20))) // before the week of joining
    await friend(insertRound('friend-odd', 'millionaire', 777, daysBefore(3))) // not plausible
    const rows = await friend<Row>(`select * from public.leaderboard() order by total_points desc`)
    expect(rows.map((r) => [r.nickname, Number(r.week_points), Number(r.total_points)])).toEqual([
      ['Max', 32000, 32000 + 64000 + 2500],
      ['Luca', 1500, 1500],
    ])
  })

  it('splits the points by subject and the Millionär across all subjects', async () => {
    const weekStart = (
      await db.query<{ e: number }>(`select extract(epoch from public.league_week_start(now()))::float8 as e`)
    ).rows[0].e
    const daysBefore = (days: number) => new Date((weekStart - days * 86400) * 1000).toISOString()
    const now = new Date().toISOString()
    await friend(insertRound('friend-statik', 'learn', 500, now, 'statik'))
    await friend(insertRound('friend-statik-0', 'learn', 0, now, 'statik')) // no points: no entry
    await friend(insertRound('friend-alle', 'millionaire', 300, now, 'alle'))
    await friend(insertRound('friend-alle-old', 'millionaire', 1000000, daysBefore(3), 'alle'))
    await friend(insertRound('friend-alle-odd', 'millionaire', 999, now, 'alle')) // not plausible
    await friend(insertRound('friend-before-statik', 'learn', 700, daysBefore(20), 'statik')) // before joining
    await luca(insertRound('luca-chemie', 'survival', 200, now, 'chemie'))
    const rows = await friend<Row>(`select * from public.leaderboard() order by total_points desc`)
    const max = rows.find((r) => r.nickname === 'Max')!
    const lucaRow = rows.find((r) => r.nickname === 'Luca')!
    // the rounds from before (subject "demo") are assigned to their subject as well
    expect(max.week_by_subject).toEqual({ demo: 32000, statik: 500, alle: 300 })
    expect(max.total_by_subject).toEqual({ demo: 32000 + 64000 + 2500, statik: 500, alle: 1000300 })
    expect(lucaRow.week_by_subject).toEqual({ demo: 1500, chemie: 200 })
    expect(lucaRow.total_by_subject).toEqual({ demo: 1500, chemie: 200 })
    // together the parts make up the points of the week and the all-time points
    const sum = (points: Record<string, number>) => Object.values(points).reduce((a, b) => a + b, 0)
    for (const row of rows) {
      expect(sum(row.week_by_subject)).toBe(Number(row.week_points))
      expect(sum(row.total_by_subject)).toBe(Number(row.total_points))
    }
  })

  it('shows a streak only while it is alive and cleans the published mastery', async () => {
    const today = (await db.query<{ d: string }>(`select public.league_today()::text as d`)).rows[0].d
    await friend(`select public.publish_leaderboard_stats(5, $1::date, '{"demo": 42.4, "x": "a", "y": 140}')`, [today])
    await luca(`select public.publish_leaderboard_stats(9, $1::date - 3, '{"demo": 100}')`, [today])
    const rows = await friend<Row>(`select * from public.leaderboard()`)
    const max = rows.find((r) => r.nickname === 'Max')!
    const lucaRow = rows.find((r) => r.nickname === 'Luca')!
    expect(max.streak).toBe(5)
    expect(max.mastery).toEqual({ demo: 42 })
    expect(lucaRow.streak).toBe(0)
    expect(lucaRow.mastery).toEqual({ demo: 100 })
    expect(await as(FRIEND2, true, `select public.publish_leaderboard_stats(1, null, '{}') as ok`)).toEqual([
      { ok: false },
    ])
  })

  it('starts each week on Monday at 4:00 German time', async () => {
    const start = async (at: string) =>
      (
        await db.query<{ s: string }>(
          `select to_char(public.league_week_start($1::timestamptz) at time zone 'Europe/Berlin', 'YYYY-MM-DD HH24:MI') as s`,
          [at],
        )
      ).rows[0].s
    expect(await start('2026-12-16T10:00:00+01:00')).toBe('2026-12-14 04:00')
    expect(await start('2026-12-14T03:59:00+01:00')).toBe('2026-12-07 04:00')
    expect(await start('2026-12-14T04:00:00+01:00')).toBe('2026-12-14 04:00')
    // the night of the clock change
    expect(await start('2027-03-29T05:00:00+02:00')).toBe('2027-03-29 04:00')
    expect(await start('2027-11-01T03:30:00+01:00')).toBe('2027-10-25 04:00')
  })
})

describe('leaving', () => {
  it('lets Luca leave the leaderboard and keep syncing', async () => {
    await luca(`select public.leave_leaderboard()`)
    await luca(insertRound('luca-4', 'learn', 200))
    const rows = await friend<Row>(`select nickname from public.leaderboard()`)
    expect(rows.map((r) => r.nickname)).toEqual(['Max'])
  })

  it('deletes a whole account with all its data', async () => {
    await friend(`select public.delete_my_account()`)
    const left = await db.query(
      `select (select count(*) from auth.users where id = $1) as users,
              (select count(*) from public.game_results where user_id = $1) as rounds,
              (select count(*) from public.leaderboard_members where user_id = $1) as members`,
      [FRIEND],
    )
    expect(left.rows[0]).toEqual({ users: 0, rounds: 0, members: 0 })
  })

  it('cannot be called without signing in', async () => {
    await expect(as(null, false, `select public.delete_my_account()`)).rejects.toThrow(/permission denied/)
  })
})
