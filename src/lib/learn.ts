import { isDue, isNew, NEW_CARD, type LeitnerState } from './leitner.ts'
import { defaultRng, shuffle, type Rng } from './random.ts'
import type { Question } from './schema.ts'

/** Euros per correct answer outside the Millionär mode: difficulty × 100 € (section 8). */
export const pointsFor = (q: Pick<Question, 'difficulty'>): number => q.difficulty * 100

export interface LearnPlan {
  /** due questions, in random order */
  due: Question[]
  /** new questions within today's limit, in the order of the question file */
  fresh: Question[]
  /** all new questions in the selection, regardless of the limit */
  freshAvailable: number
}

/**
 * What the Lernmodus asks today: every due question plus new questions up to the remaining
 * daily allowance. New questions keep the file order, so chapters are learned one after another.
 */
export function planLearnSession(
  questions: readonly Question[],
  states: ReadonlyMap<string, LeitnerState>,
  today: string,
  newAllowance: number,
  rng: Rng = defaultRng,
): LearnPlan {
  const state = (q: Question) => states.get(q.id) ?? NEW_CARD
  const due = questions.filter((q) => isDue(state(q), today))
  const allFresh = questions.filter((q) => isNew(state(q)))
  return {
    due: shuffle(due, rng),
    fresh: allFresh.slice(0, Math.max(0, newAllowance)),
    freshAvailable: allFresh.length,
  }
}
