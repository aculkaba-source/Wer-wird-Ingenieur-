import type { Question } from './schema.ts'
import { defaultRng, shuffle, type Rng } from './random.ts'

/** Subject id stored with a Millionär round that mixes all subjects (game_results.subject_id). */
export const ALL_SUBJECTS_ID = 'alle'
export const ALL_SUBJECTS_NAME = 'Alle Fächer'

/** Prize per stage in euros (stage 1 = index 0). */
export const PRIZE_LADDER = [
  50, 100, 200, 300, 500, 1_000, 2_000, 4_000, 8_000, 16_000, 32_000, 64_000, 125_000, 500_000, 1_000_000,
] as const

/** Stages (1-based) whose prize is guaranteed once reached. */
export const SAFETY_STAGES = [5, 10] as const

export const MAX_STAGES = PRIZE_LADDER.length

export const prizeForStage = (stage: number): number => (stage >= 1 ? PRIZE_LADDER[stage - 1] : 0)

export const isSafetyStage = (stage: number): boolean => (SAFETY_STAGES as readonly number[]).includes(stage)

/** Stages 1–3 → difficulty 1, 4–6 → 2, … 13–15 → 5. */
export const targetDifficulty = (stage: number): number => Math.min(5, Math.ceil(stage / 3))

/** Winnings when quitting after `answeredCorrectly` correct answers. */
export const prizeOnQuit = (answeredCorrectly: number): number => prizeForStage(answeredCorrectly)

/** Winnings after a wrong answer: falls back to the last safety stage reached. */
export function prizeOnWrong(answeredCorrectly: number): number {
  let safe = 0
  for (const s of SAFETY_STAGES) if (answeredCorrectly >= s) safe = prizeForStage(s)
  return safe
}

/** Map question id → time it was last answered (ms since epoch). */
export type LastAnswered = ReadonlyMap<string, number>

/**
 * Picks up to 15 questions with rising difficulty.
 * For each stage the question with the nearest difficulty is chosen; among equally close
 * questions those not answered for the longest time (or never) win, ties broken randomly.
 * With fewer than 15 questions in the pool, all of them are used (shorter game).
 */
export function selectMillionaireQuestions(
  pool: readonly Question[],
  lastAnswered: LastAnswered = new Map(),
  rng: Rng = defaultRng,
): Question[] {
  // random tie-breaker fixed per question for this selection
  const tieBreak = new Map(pool.map((q) => [q.id, rng()]))
  const remaining = [...pool]
  const picked: Question[] = []
  const stages = Math.min(MAX_STAGES, pool.length)
  for (let stage = 1; stage <= stages; stage++) {
    picked.push(takeBest(remaining, targetDifficulty(stage), lastAnswered, tieBreak))
  }
  return sortByDifficulty(picked)
}

/**
 * Picks up to 15 questions from several subjects, spread evenly: the subjects take turns in a
 * random order (with 5 subjects each gets 3 stages, at different difficulties), so a subject with
 * many questions does not crowd out the others. Within the subject of a stage the choice works
 * like selectMillionaireQuestions. A subject that runs out of questions is skipped. Questions of
 * the same difficulty are shuffled, so the subjects do not come in a fixed rotation.
 */
export function selectMixedMillionaireQuestions(
  pools: readonly (readonly Question[])[],
  lastAnswered: LastAnswered = new Map(),
  rng: Rng = defaultRng,
): Question[] {
  const remaining = pools.filter((p) => p.length > 0).map((p) => [...p])
  const tieBreak = new Map(remaining.flat().map((q) => [q.id, rng()]))
  const turns = shuffle(
    remaining.map((_, i) => i),
    rng,
  )
  const picked: Question[] = []
  const stages = Math.min(
    MAX_STAGES,
    remaining.reduce((n, p) => n + p.length, 0),
  )
  for (let stage = 1, turn = 0; stage <= stages; stage++) {
    // the next subject in turn that still has questions (there is one: stages ≤ all questions)
    let pool = remaining[turns[turn++ % turns.length]]
    while (pool.length === 0) pool = remaining[turns[turn++ % turns.length]]
    picked.push(takeBest(pool, targetDifficulty(stage), lastAnswered, tieBreak))
  }
  return sortByDifficulty(shuffle(picked, rng))
}

/** Removes and returns the best question for the target difficulty from a non-empty list. */
function takeBest(
  remaining: Question[],
  target: number,
  lastAnswered: LastAnswered,
  tieBreak: Map<string, number>,
): Question {
  let best = 0
  for (let i = 1; i < remaining.length; i++) {
    if (compare(remaining[i], remaining[best], target, lastAnswered, tieBreak) < 0) best = i
  }
  return remaining.splice(best, 1)[0]
}

/** Keeps the difficulty rising even if the nearest grade had to be borrowed from above. */
const sortByDifficulty = (picked: readonly Question[]): Question[] =>
  picked
    .map((q, i) => ({ q, i }))
    .sort((a, b) => a.q.difficulty - b.q.difficulty || a.i - b.i)
    .map(({ q }) => q)

function compare(
  a: Question,
  b: Question,
  target: number,
  lastAnswered: LastAnswered,
  tieBreak: Map<string, number>,
): number {
  const distance = Math.abs(a.difficulty - target) - Math.abs(b.difficulty - target)
  if (distance !== 0) return distance
  const age = (lastAnswered.get(a.id) ?? 0) - (lastAnswered.get(b.id) ?? 0)
  if (age !== 0) return age
  return (tieBreak.get(a.id) ?? 0) - (tieBreak.get(b.id) ?? 0)
}
