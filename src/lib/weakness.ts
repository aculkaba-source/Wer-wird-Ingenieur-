import { defaultRng, shuffle, type Rng } from './random.ts'
import type { Question } from './schema.ts'

/** Size of a Schwächen-Training round (section 7.5: 10–20 questions). */
export const WEAKNESS_MAX = 20
export const WEAKNESS_MIN = 10

export interface WeaknessStats {
  box: number
  correctCount: number
  wrongCount: number
  /** ISO timestamp, may be empty */
  lastAnsweredAt: string
}

export const errorRate = (s: Pick<WeaknessStats, 'correctCount' | 'wrongCount'>): number => {
  const total = s.correctCount + s.wrongCount
  return total === 0 ? 0 : s.wrongCount / total
}

const isWeakBox = (box: number) => box === 1 || box === 2

/**
 * The questions a player struggles with most: first those in box 1–2, then other questions
 * that were answered wrongly before; within each group the highest error rate first.
 * At most `max` questions, returned in random order.
 */
export function selectWeakQuestions(
  questions: readonly Question[],
  stats: ReadonlyMap<string, WeaknessStats>,
  max: number = WEAKNESS_MAX,
  rng: Rng = defaultRng,
): Question[] {
  const ranked = questions
    .map((q) => ({ q, s: stats.get(q.id) }))
    .filter((e): e is { q: Question; s: WeaknessStats } => !!e.s && (isWeakBox(e.s.box) || e.s.wrongCount > 0))
    .sort(
      (a, b) =>
        Number(isWeakBox(b.s.box)) - Number(isWeakBox(a.s.box)) ||
        errorRate(b.s) - errorRate(a.s) ||
        b.s.wrongCount - a.s.wrongCount ||
        a.s.box - b.s.box ||
        (Date.parse(a.s.lastAnsweredAt) || 0) - (Date.parse(b.s.lastAnsweredAt) || 0),
    )
  return shuffle(
    ranked.slice(0, Math.max(0, max)).map((e) => e.q),
    rng,
  )
}
