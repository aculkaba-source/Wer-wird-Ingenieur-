import { addDays, daysBetween, learningDay } from './leitner.ts'

/** The parts of a stored round this module needs (see GameResult in db.ts). */
export interface RoundLike {
  mode: string
  details: unknown
  /** ISO timestamp */
  createdAt: string
}

/** Answers per learning day needed for the day to count for the streak (section 8). */
export const STREAK_MIN_ANSWERS = 10

const count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0)

/** How many questions were answered in a round, repetitions included (0 for non-rounds). */
export function answersIn(round: RoundLike): number {
  const d = (typeof round.details === 'object' && round.details !== null ? round.details : {}) as Record<
    string,
    unknown
  >
  switch (round.mode) {
    case 'millionaire':
      return Array.isArray(d.answers) ? d.answers.length : 0
    case 'learn':
    case 'weakness':
      return count(d.answered) + count(d.repeated)
    case 'exam':
    case 'survival':
      return count(d.answered)
    default:
      return 0
  }
}

/** Answers per learning day ("YYYY-MM-DD"); a round counts for the day it started. */
export function answersPerDay(rounds: readonly RoundLike[]): Map<string, number> {
  const days = new Map<string, number>()
  for (const r of rounds) {
    const n = answersIn(r)
    if (n === 0) continue
    const day = learningDay(new Date(r.createdAt))
    days.set(day, (days.get(day) ?? 0) + n)
  }
  return days
}

export interface StreakInfo {
  /** learning days in a row with enough answers, up to today (or yesterday while today is still open) */
  current: number
  longest: number
  /** answers on the current learning day */
  today: number
  /** today already counts for the streak */
  todayDone: boolean
}

export function streakInfo(perDay: ReadonlyMap<string, number>, today: string): StreakInfo {
  const counts = (day: string) => perDay.get(day) ?? 0
  const todayCount = counts(today)
  const todayDone = todayCount >= STREAK_MIN_ANSWERS
  let current = 0
  for (let day = todayDone ? today : addDays(today, -1); counts(day) >= STREAK_MIN_ANSWERS; day = addDays(day, -1))
    current++

  const active = [...perDay.entries()]
    .filter(([, n]) => n >= STREAK_MIN_ANSWERS)
    .map(([d]) => d)
    .sort()
  let longest = 0
  let run = 0
  for (let i = 0; i < active.length; i++) {
    run = i > 0 && daysBetween(active[i - 1], active[i]) === 1 ? run + 1 : 1
    longest = Math.max(longest, run)
  }
  return { current, longest, today: todayCount, todayDone }
}

/** 1 Mio., 2 Mio., 5 Mio., 10 Mio., 20 Mio., 50 Mio., … */
export function kontoGoal(konto: number): number {
  const steps = [1, 2, 5]
  for (let power = 6; ; power++) {
    for (const s of steps) {
      const goal = s * 10 ** power
      if (konto < goal) return goal
    }
  }
}

const millions = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 })

/** 1_000_000 → "1 Million", 2_000_000 → "2 Mio. €" */
export function formatGoal(goal: number): string {
  return goal === 1_000_000 ? 'Million' : `${millions.format(goal / 1_000_000)} Mio. €`
}

/** The exam date of a subject: a date entered in the app wins over subjects.json. */
export function examDateOf(
  subject: { id: string; examDate: string | null },
  examDates: Readonly<Record<string, string>>,
): string | null {
  return examDates[subject.id] ?? subject.examDate ?? null
}

/** "Prüfung heute", "Prüfung morgen", "Prüfung in 12 Tagen"; null once the exam is over. */
export function examCountdown(examDate: string | null, today: string): { days: number; text: string } | null {
  if (!examDate) return null
  const days = daysBetween(today, examDate)
  if (days < 0) return null
  return { days, text: days === 0 ? 'Prüfung heute' : days === 1 ? 'Prüfung morgen' : `Prüfung in ${days} Tagen` }
}
