import { defaultRng, randomBetween, shuffle, type Rng } from './random.ts'

export type JokerKind = 'fiftyFifty' | 'audience' | 'phone'

/**
 * 50:50 — returns the two wrong answer indices to remove (indices into the original answers).
 */
export function fiftyFifty(correct: number, answerCount = 4, rng: Rng = defaultRng): number[] {
  const wrong = Array.from({ length: answerCount }, (_, i) => i).filter((i) => i !== correct)
  return shuffle(wrong, rng)
    .slice(0, answerCount - 2)
    .sort((a, b) => a - b)
}

/** Share range (in %) the correct answer gets from the audience, by difficulty 1–5. */
const AUDIENCE_SHARE: Record<number, [number, number]> = {
  1: [68, 85],
  2: [56, 72],
  3: [46, 60],
  4: [38, 50],
  5: [32, 42],
}

/** Same after 50:50, when only two answers are left. */
const AUDIENCE_SHARE_TWO: Record<number, [number, number]> = {
  1: [80, 92],
  2: [72, 85],
  3: [64, 76],
  4: [58, 68],
  5: [55, 62],
}

/**
 * Publikumsjoker for multiple choice. Returns percentages per answer index (sum 100);
 * answers not in `available` (removed by 50:50) get 0. The correct answer always gets the
 * strictly largest share, but less clearly the harder the question.
 */
export function audienceVote(
  correct: number,
  available: readonly number[],
  difficulty: number,
  answerCount = 4,
  rng: Rng = defaultRng,
): number[] {
  const wrong = available.filter((i) => i !== correct)
  const level = Math.min(5, Math.max(1, Math.round(difficulty)))
  const [lo, hi] = (wrong.length <= 1 ? AUDIENCE_SHARE_TWO : AUDIENCE_SHARE)[level]
  const correctShare = randomBetween(lo, hi, rng)

  let wrongShares: number[] = []
  for (let attempt = 0; attempt < 50; attempt++) {
    const weights = wrong.map(() => 0.2 + rng())
    const total = weights.reduce((a, b) => a + b, 0)
    wrongShares = weights.map((w) => ((100 - correctShare) * w) / total)
    if (wrongShares.every((s) => s < correctShare - 4)) break
    wrongShares = wrong.map(() => (100 - correctShare) / wrong.length) // fallback: even split
  }

  const raw = new Array<number>(answerCount).fill(0)
  raw[correct] = correctShare
  wrong.forEach((i, k) => (raw[i] = wrongShares[k]))
  const result = roundToHundred(raw)
  // rounding must never make a wrong answer tie with the correct one
  for (const i of wrong) {
    if (result[i] >= result[correct]) {
      const diff = result[i] - result[correct] + 1
      result[i] -= diff
      result[correct] += diff
    }
  }
  return result
}

/** Largest remainder rounding so that the integers add up to exactly 100. */
export function roundToHundred(values: readonly number[]): number[] {
  const floors = values.map(Math.floor)
  let missing = 100 - floors.reduce((a, b) => a + b, 0)
  const order = values
    .map((v, i) => ({ i, rest: v - Math.floor(v) }))
    .filter(({ i }) => values[i] > 0)
    .sort((a, b) => b.rest - a.rest)
  for (let k = 0; missing > 0 && order.length > 0; k = (k + 1) % order.length, missing--) floors[order[k].i]++
  return floors
}

export interface EstimateRange {
  low: number
  high: number
}

/**
 * Publikumsjoker for numeric questions: an estimated range that always contains the solution.
 * The range gets wider with difficulty and the solution is not necessarily in the middle.
 */
export function audienceEstimate(solution: number, difficulty: number, rng: Rng = defaultRng): EstimateRange {
  const d = Math.min(5, Math.max(1, Math.round(difficulty)))
  const scale = solution === 0 ? 1 : Math.abs(solution)
  const halfWidth = (0.08 + 0.07 * (d - 1)) * scale // ±8 % (leicht) … ±36 % (schwer)
  const center = solution + randomBetween(-0.7, 0.7, rng) * halfWidth
  let low = center - halfWidth
  let high = center + halfWidth
  // round outwards to a readable step, so the range still contains the solution
  const step = niceStep((high - low) / 10)
  low = Math.floor(low / step) * step
  high = Math.ceil(high / step) * step
  // keep the sign of positive quantities sensible (e.g. no negative lengths)
  if (solution > 0 && low < 0) low = 0
  if (solution < 0 && high > 0) high = 0
  return { low: cleanFloat(low), high: cleanFloat(high) }
}

function niceStep(raw: number): number {
  const exp = Math.floor(Math.log10(raw))
  const base = 10 ** exp
  const m = raw / base
  const nice = m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10
  return nice * base
}

function cleanFloat(n: number): number {
  return Number.parseFloat(n.toPrecision(10))
}
