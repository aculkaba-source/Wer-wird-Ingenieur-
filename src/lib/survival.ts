import { defaultRng, type Rng } from './random.ts'
import type { Question } from './schema.ts'

/** Correct answers per difficulty step: level 1 for the first 3, level 2 for the next 3, … */
export const SURVIVAL_STEP = 3

/** Target difficulty after `correct` correct answers in a row (slowly rising, at most 5). */
export const survivalLevel = (correct: number): number => Math.min(5, 1 + Math.floor(correct / SURVIVAL_STEP))

/**
 * A random question that was not asked in this run yet, as close as possible to the target
 * difficulty. Returns null when every question of the pool has been asked.
 */
export function pickSurvivalQuestion(
  pool: readonly Question[],
  used: ReadonlySet<string>,
  correct: number,
  rng: Rng = defaultRng,
): Question | null {
  const left = pool.filter((q) => !used.has(q.id))
  if (left.length === 0) return null
  const target = survivalLevel(correct)
  const distance = (q: Question) => Math.abs(q.difficulty - target)
  const best = Math.min(...left.map(distance))
  const candidates = left.filter((q) => distance(q) === best)
  return candidates[Math.min(candidates.length - 1, Math.floor(rng() * candidates.length))]
}
