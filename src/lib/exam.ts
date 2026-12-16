import { defaultRng, shuffle, type Rng } from './random.ts'
import type { Question } from './schema.ts'

/** Lengths of an exam simulation the player can choose (section 7.3). */
export const EXAM_SIZES = [10, 20, 30] as const

/** Choices for the time limit per question, in minutes. */
export const MINUTE_OPTIONS = [1, 1.5, 2, 3, 4, 5] as const
export const DEFAULT_MINUTES_PER_QUESTION = 2

/** The grades of the scale, best first; below the last threshold the grade is 5,0. */
export const GRADES = [1.0, 1.3, 1.7, 2.0, 2.3, 2.7, 3.0, 3.3, 3.7, 4.0] as const
export const FAIL_GRADE = 5.0
/** Minimum percentage for each grade in GRADES (configurable in the settings). */
export const DEFAULT_GRADE_SCALE: readonly number[] = [95, 90, 85, 80, 75, 70, 65, 60, 55, 50]

/** A usable scale: one threshold per grade, each between 0 and 100, strictly falling. */
export function isValidGradeScale(scale: unknown): scale is number[] {
  return (
    Array.isArray(scale) &&
    scale.length === GRADES.length &&
    scale.every(
      (v, i) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100 && (i === 0 || v < scale[i - 1]),
    )
  )
}

/** The grade for a percentage (0–100). */
export function gradeFor(percent: number, scale: readonly number[] = DEFAULT_GRADE_SCALE): number {
  const thresholds = isValidGradeScale(scale) ? scale : DEFAULT_GRADE_SCALE
  for (let i = 0; i < GRADES.length; i++) if (percent >= thresholds[i] - 1e-9) return GRADES[i]
  return FAIL_GRADE
}

/** 1.3 → "1,3" */
export const formatGrade = (grade: number): string => grade.toFixed(1).replace('.', ',')

/** The lengths offered for a pool: 10, 20, 30 where possible, or "all" if the pool is smaller. */
export function examSizeOptions(poolSize: number): number[] {
  const largest = EXAM_SIZES[EXAM_SIZES.length - 1]
  if (poolSize >= largest) return [...EXAM_SIZES]
  const sizes: number[] = EXAM_SIZES.filter((s) => s < poolSize)
  if (poolSize > 0) sizes.push(poolSize)
  return sizes
}

/**
 * Mixed difficulty: the questions are drawn in turn from every difficulty level of the pool,
 * so all levels are represented about equally; the exam itself is in random order.
 */
export function selectExamQuestions(pool: readonly Question[], count: number, rng: Rng = defaultRng): Question[] {
  const byLevel = new Map<number, Question[]>()
  for (const q of shuffle(pool, rng)) {
    const list = byLevel.get(q.difficulty) ?? []
    list.push(q)
    byLevel.set(q.difficulty, list)
  }
  const levels = [...byLevel.keys()].sort((a, b) => a - b)
  const target = Math.min(Math.max(0, count), pool.length)
  const picked: Question[] = []
  while (picked.length < target) {
    for (const level of levels) {
      const next = byLevel.get(level)?.pop()
      if (next && picked.length < target) picked.push(next)
    }
  }
  return shuffle(picked, rng)
}

/** Total time for an exam in milliseconds. */
export const examDurationMs = (count: number, minutesPerQuestion: number): number =>
  Math.round(count * minutesPerQuestion * 60_000)

/** 754_000 → "12:34", 3_600_000 → "60:00" (rounded up to whole seconds). */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

export interface ExamScore {
  total: number
  answered: number
  correct: number
  /** 0–100 */
  percent: number
  grade: number
}

/** Unanswered questions count as wrong. */
export function scoreExam(
  results: readonly { answered: boolean; correct: boolean }[],
  scale: readonly number[] = DEFAULT_GRADE_SCALE,
): ExamScore {
  const total = results.length
  const correct = results.filter((r) => r.correct).length
  const percent = total === 0 ? 0 : (correct / total) * 100
  return {
    total,
    answered: results.filter((r) => r.answered).length,
    correct,
    percent,
    grade: gradeFor(percent, scale),
  }
}
