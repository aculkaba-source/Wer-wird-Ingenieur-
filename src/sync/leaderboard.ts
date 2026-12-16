import { parseLeaderboardRows, type LeaderboardRow, type PublishedStats } from '../lib/leaderboard.ts'
import { getSupabase } from './client.ts'
import { leaderboardErrorMessage } from './messages.ts'

/** Calls a database function of phase 6; throws an Error with a German message. */
async function call<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const client = await getSupabase()
  const { data, error } = await client.rpc(fn, args)
  if (error) throw new Error(leaderboardErrorMessage(error))
  return data as T
}

export type JoinCheck = 'ok' | 'not_configured' | 'invalid_code' | 'invalid_nickname' | 'nickname_taken'

/** Checks code and nickname without creating an account. */
export async function checkJoin(code: string, nickname: string): Promise<JoinCheck> {
  return call<JoinCheck>('leaderboard_check', { p_code: code, p_nickname: nickname })
}

export async function joinLeaderboard(code: string, nickname: string): Promise<void> {
  await call('join_leaderboard', { p_code: code, p_nickname: nickname })
  // a new member starts without stats on the server: send them again
  writePublished(null)
}

/** All members (nickname and points only), or null if this account is not in the leaderboard. */
export async function fetchLeaderboard(): Promise<LeaderboardRow[] | null> {
  const rows = parseLeaderboardRows(await call<unknown>('leaderboard'))
  // the database returns nothing at all to non-members
  return rows.some((r) => r.isMe) ? rows : null
}

export async function setNickname(nickname: string): Promise<void> {
  await call('set_leaderboard_nickname', { p_nickname: nickname })
}

export async function leaveLeaderboard(): Promise<void> {
  await call('leave_leaderboard')
}

/** Publishes streak and % mastered; false if this account is not in the leaderboard. */
export async function publishStats(stats: PublishedStats): Promise<boolean> {
  return call<boolean>('publish_leaderboard_stats', {
    p_streak: stats.streak,
    p_streak_day: stats.streakDay,
    p_mastery: stats.mastery,
  })
}

export async function deleteMyAccountOnServer(): Promise<void> {
  await call('delete_my_account')
}

// the last published stats (account|signature), so unchanged values are not sent again
const PUBLISHED_KEY = 'wer-wird-ingenieur:leaderboard-published'

export function readPublished(): string | null {
  try {
    return localStorage.getItem(PUBLISHED_KEY)
  } catch {
    return null
  }
}

export function writePublished(signature: string | null): void {
  try {
    if (signature === null) localStorage.removeItem(PUBLISHED_KEY)
    else localStorage.setItem(PUBLISHED_KEY, signature)
  } catch {
    // publishing again next time does no harm
  }
}
