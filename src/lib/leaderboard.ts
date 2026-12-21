/** Leaderboard with friends (phase 6): nickname rules, views and the stats the app publishes. */

import { addDays, MAX_BOX, type LeitnerState } from './leitner.ts'
import type { StreakInfo } from './motivation.ts'

export const NICKNAME_MIN = 2
export const NICKNAME_MAX = 20
// same rule as public.leaderboard_nickname_ok() in the database
const NICKNAME_PATTERN = /^[A-Za-z0-9ÄÖÜäöüß ._-]+$/

/** German error text, or null if the nickname is fine. Expects a trimmed nickname. */
export function nicknameProblem(nickname: string): string | null {
  if (nickname.length < NICKNAME_MIN) return `Der Spitzname braucht mindestens ${NICKNAME_MIN} Zeichen.`
  if (nickname.length > NICKNAME_MAX) return `Der Spitzname darf höchstens ${NICKNAME_MAX} Zeichen haben.`
  if (!NICKNAME_PATTERN.test(nickname)) {
    return 'Erlaubt sind Buchstaben, Ziffern, Leerzeichen sowie . _ und -.'
  }
  return null
}

/** Collapses spaces, so "  Max   M. " becomes "Max M.". */
export const cleanNickname = (raw: string): string => raw.trim().replace(/\s+/g, ' ')

/** One member as the database function public.leaderboard() returns it. */
export interface LeaderboardRow {
  nickname: string
  isMe: boolean
  weekPoints: number
  /** all points since the week of joining; null while the database does not have the all-time ranking yet */
  totalPoints: number | null
  /**
   * The points of the week and the all-time points per subject id; ALL_SUBJECTS_ID ("alle") is the
   * Millionär across all subjects. null while the database does not have them yet.
   */
  weekBySubject: Record<string, number> | null
  totalBySubject: Record<string, number> | null
  streak: number
  /** % mastered per subject id */
  mastery: Record<string, number>
}

export interface RankedEntry {
  rank: number
  nickname: string
  isMe: boolean
  value: number
}

export type LeaderboardView = 'week' | 'total' | 'streak' | 'mastery'

/**
 * Sorted list for one view. Others appear only with a value above 0 (so a former player drops out
 * of the weekly league once a week passes without points); the own entry is always there.
 * Equal values share a rank (1, 2, 2, 4).
 */
export function rankBy(rows: readonly LeaderboardRow[], value: (r: LeaderboardRow) => number): RankedEntry[] {
  const sorted = rows
    .map((r) => ({ nickname: r.nickname, isMe: r.isMe, value: value(r) }))
    .filter((e) => e.value > 0 || e.isMe)
    .sort((a, b) => b.value - a.value || a.nickname.localeCompare(b.nickname, 'de'))
  let rank = 0
  return sorted.map((e, i) => {
    if (i === 0 || e.value !== sorted[i - 1].value) rank = i + 1
    return { ...e, rank }
  })
}

/**
 * Ranking of one view. For the weekly league and the all-time ranking, `subjectId` limits the
 * points to one subject (or "alle", the Millionär across all subjects); without it all points
 * count. For % mastered it names the subject.
 */
export function viewEntries(
  rows: readonly LeaderboardRow[],
  view: LeaderboardView,
  subjectId?: string | null,
): RankedEntry[] {
  switch (view) {
    case 'week':
      return rankBy(rows, (r) => (subjectId ? (r.weekBySubject?.[subjectId] ?? 0) : r.weekPoints))
    case 'total':
      return rankBy(rows, (r) => (subjectId ? (r.totalBySubject?.[subjectId] ?? 0) : (r.totalPoints ?? 0)))
    case 'streak':
      return rankBy(rows, (r) => r.streak)
    case 'mastery':
      return rankBy(rows, (r) => (subjectId ? (r.mastery[subjectId] ?? 0) : 0))
  }
}

/** A JSON object of numbers per subject id; other values are skipped. null if it is not an object. */
function numbersById(value: unknown): Record<string, number> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
  const numbers: Record<string, number> = {}
  for (const [k, v] of Object.entries(value)) if (typeof v === 'number' && Number.isFinite(v)) numbers[k] = v
  return numbers
}

/** Database row (snake_case, bigint as string) → LeaderboardRow; skips anything malformed. */
export function parseLeaderboardRows(data: unknown): LeaderboardRow[] {
  if (!Array.isArray(data)) return []
  return data.flatMap((raw: unknown) => {
    if (typeof raw !== 'object' || raw === null) return []
    const r = raw as Record<string, unknown>
    if (typeof r.nickname !== 'string') return []
    return [
      {
        nickname: r.nickname,
        isMe: r.is_me === true,
        weekPoints: Number(r.week_points) || 0,
        totalPoints: r.total_points === undefined || r.total_points === null ? null : Number(r.total_points) || 0,
        weekBySubject: numbersById(r.week_by_subject),
        totalBySubject: numbersById(r.total_by_subject),
        streak: Number(r.streak) || 0,
        mastery: numbersById(r.mastery) ?? {},
      },
    ]
  })
}

export interface PublishedStats {
  streak: number
  /** learning day the streak refers to (today if done today, else yesterday); null without streak */
  streakDay: string | null
  /** % mastered (0…100, whole numbers) per subject with questions */
  mastery: Record<string, number>
}

export function publishedStats(
  streak: StreakInfo,
  today: string,
  subjects: readonly { id: string; questionIds: readonly string[] }[],
  states: ReadonlyMap<string, LeitnerState>,
): PublishedStats {
  const mastery: Record<string, number> = {}
  for (const s of subjects) {
    if (s.questionIds.length === 0) continue
    const mastered = s.questionIds.filter((id) => states.get(id)?.box === MAX_BOX).length
    mastery[s.id] = Math.round((100 * mastered) / s.questionIds.length)
  }
  return {
    streak: streak.current,
    streakDay: streak.current === 0 ? null : streak.todayDone ? today : addDays(today, -1),
    mastery,
  }
}

/** Stable text of the stats, to publish only when something changed. */
export const statsSignature = (s: PublishedStats): string =>
  JSON.stringify([s.streak, s.streakDay, Object.entries(s.mastery).sort()])
