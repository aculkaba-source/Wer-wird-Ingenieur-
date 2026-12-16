import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { db, type GameResult } from '../db/db.ts'
import { isRound } from '../db/repo.ts'
import { evaluateBadges, type Badge } from '../lib/badges.ts'
import { MAX_BOX, type LeitnerState } from '../lib/leitner.ts'
import { answersIn, answersPerDay, kontoGoal, streakInfo, type StreakInfo } from '../lib/motivation.ts'
import { useAppData } from './useAppData.ts'
import { useLeitnerStates, useToday } from './useProgress.ts'

export interface BadgeState extends Badge {
  /** ISO timestamp when it was earned; null if not (yet) stored */
  earnedAt: string | null
  /** earned now or before */
  earned: boolean
}

export interface Motivation {
  konto: number
  /** the next goal of the account: 1 million, then 2, 5, 10 million … */
  goal: number
  streak: StreakInfo
  totalAnswers: number
  roundsPlayed: number
  badges: BadgeState[]
  earnedCount: number
}

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
const details = (r: GameResult) =>
  (typeof r.details === 'object' && r.details !== null ? r.details : {}) as Record<string, unknown>

export function computeMotivation(
  results: readonly GameResult[],
  states: ReadonlyMap<string, LeitnerState>,
  subjects: readonly { id: string; name: string; questionIds: string[] }[],
  today: string,
): Motivation {
  const rounds = results.filter(isRound)
  const konto = results.reduce((sum, r) => sum + r.score, 0)
  const streak = streakInfo(answersPerDay(rounds), today)
  const totalAnswers = rounds.reduce((sum, r) => sum + answersIn(r), 0)
  const earnedAt = new Map(
    results.filter((r) => r.mode === 'badge').map((r) => [String(details(r).badge ?? r.id.slice(6)), r.createdAt]),
  )
  const badges = evaluateBadges({
    roundsPlayed: rounds.length,
    totalAnswers,
    longestStreak: streak.longest,
    konto,
    millionWon: rounds.some((r) => r.mode === 'millionaire' && r.score >= 1_000_000),
    perfectExam: rounds.some(
      (r) => r.mode === 'exam' && num(details(r).count) >= 10 && num(details(r).correct) === num(details(r).count),
    ),
    survivalBest: Math.max(0, ...rounds.filter((r) => r.mode === 'survival').map((r) => num(details(r).correct))),
    subjects: subjects.map((s) => ({
      id: s.id,
      name: s.name,
      total: s.questionIds.length,
      mastered: s.questionIds.filter((id) => states.get(id)?.box === MAX_BOX).length,
    })),
  }).map((b): BadgeState => {
    const at = earnedAt.get(b.id) ?? null
    return { ...b, earnedAt: at, earned: at !== null || b.reached }
  })
  return {
    konto,
    goal: kontoGoal(konto),
    streak,
    totalAnswers,
    roundsPlayed: rounds.length,
    badges,
    earnedCount: badges.filter((b) => b.earned).length,
  }
}

/** Account, goal, streak and badges for the dashboard; undefined while loading. */
export function useMotivation(): Motivation | undefined {
  const { data } = useAppData()
  const results = useLiveQuery(() => db.gameResults.toArray(), [])
  const states = useLeitnerStates()
  const today = useToday()
  const subjects = useMemo(
    () =>
      data.subjects.map((s) => ({ id: s.subject.id, name: s.subject.name, questionIds: s.questions.map((q) => q.id) })),
    [data],
  )
  return useMemo(
    () => (results && states ? computeMotivation(results, states, subjects, today) : undefined),
    [results, states, subjects, today],
  )
}
