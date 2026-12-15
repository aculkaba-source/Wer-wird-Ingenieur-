import { describe, expect, it } from 'vitest'
import {
  DEFAULT_GRADE_SCALE,
  examDurationMs,
  examSizeOptions,
  formatClock,
  formatGrade,
  gradeFor,
  isValidGradeScale,
  scoreExam,
  selectExamQuestions,
} from './exam.ts'
import { seededRng } from './random.ts'
import type { Question } from './schema.ts'

const q = (n: number, difficulty: number): Question => ({
  id: `demo-${String(n).padStart(3, '0')}`,
  type: 'mc',
  chapter: 'K',
  difficulty,
  question: `Frage ${n}`,
  answers: ['a', 'b', 'c', 'd'],
  correct: 0,
  hint: 'h',
  explanation: 'e',
  image: null,
  source: null,
})

const pool = (perLevel: number[]): Question[] => {
  const out: Question[] = []
  let n = 1
  perLevel.forEach((count, i) => {
    for (let k = 0; k < count; k++) out.push(q(n++, i + 1))
  })
  return out
}

describe('grades', () => {
  it('follows the default scale of section 7.3', () => {
    expect(gradeFor(100)).toBe(1.0)
    expect(gradeFor(95)).toBe(1.0)
    expect(gradeFor(94.9)).toBe(1.3)
    expect(gradeFor(90)).toBe(1.3)
    expect(gradeFor(85)).toBe(1.7)
    expect(gradeFor(80)).toBe(2.0)
    expect(gradeFor(75)).toBe(2.3)
    expect(gradeFor(70)).toBe(2.7)
    expect(gradeFor(65)).toBe(3.0)
    expect(gradeFor(60)).toBe(3.3)
    expect(gradeFor(55)).toBe(3.7)
    expect(gradeFor(50)).toBe(4.0)
    expect(gradeFor(49.9)).toBe(5.0)
    expect(gradeFor(0)).toBe(5.0)
  })

  it('uses a custom scale and falls back to the default for a broken one', () => {
    const lenient = [90, 80, 75, 70, 65, 60, 55, 50, 45, 40]
    expect(gradeFor(90, lenient)).toBe(1.0)
    expect(gradeFor(40, lenient)).toBe(4.0)
    expect(gradeFor(95, [1, 2, 3])).toBe(1.0)
    expect(gradeFor(50, [1, 2, 3])).toBe(4.0)
  })

  it('checks scales', () => {
    expect(isValidGradeScale([...DEFAULT_GRADE_SCALE])).toBe(true)
    expect(isValidGradeScale([95, 95, 85, 80, 75, 70, 65, 60, 55, 50])).toBe(false)
    expect(isValidGradeScale([95, 90, 85, 80, 75, 70, 65, 60, 55])).toBe(false)
    expect(isValidGradeScale([101, 90, 85, 80, 75, 70, 65, 60, 55, 50])).toBe(false)
    expect(isValidGradeScale('95')).toBe(false)
  })

  it('formats grades the German way', () => {
    expect(formatGrade(1)).toBe('1,0')
    expect(formatGrade(2.3)).toBe('2,3')
  })
})

describe('selectExamQuestions', () => {
  it('mixes all difficulty levels about equally', () => {
    const picked = selectExamQuestions(pool([10, 10, 10, 10, 10]), 20, seededRng(1))
    expect(picked).toHaveLength(20)
    expect(new Set(picked.map((p) => p.id)).size).toBe(20)
    for (let level = 1; level <= 5; level++) expect(picked.filter((p) => p.difficulty === level)).toHaveLength(4)
  })

  it('takes more from other levels when one runs out', () => {
    const picked = selectExamQuestions(pool([1, 20]), 10, seededRng(2))
    expect(picked).toHaveLength(10)
    expect(picked.filter((p) => p.difficulty === 1)).toHaveLength(1)
  })

  it('uses the whole pool if it is smaller than requested', () => {
    expect(selectExamQuestions(pool([3, 2]), 10, seededRng(3))).toHaveLength(5)
    expect(selectExamQuestions([], 10)).toEqual([])
  })
})

describe('exam sizes and time', () => {
  it('offers 10, 20, 30 or all questions', () => {
    expect(examSizeOptions(40)).toEqual([10, 20, 30])
    expect(examSizeOptions(30)).toEqual([10, 20, 30])
    expect(examSizeOptions(25)).toEqual([10, 20, 25])
    expect(examSizeOptions(10)).toEqual([10])
    expect(examSizeOptions(7)).toEqual([7])
    expect(examSizeOptions(0)).toEqual([])
  })

  it('computes and formats the time limit', () => {
    expect(examDurationMs(20, 2)).toBe(40 * 60_000)
    expect(examDurationMs(10, 1.5)).toBe(15 * 60_000)
    expect(formatClock(754_000)).toBe('12:34')
    expect(formatClock(59_001)).toBe('1:00')
    expect(formatClock(-5)).toBe('0:00')
  })
})

describe('scoreExam', () => {
  it('counts unanswered questions as wrong', () => {
    const score = scoreExam([
      { answered: true, correct: true },
      { answered: true, correct: true },
      { answered: true, correct: false },
      { answered: false, correct: false },
    ])
    expect(score).toEqual({ total: 4, answered: 3, correct: 2, percent: 50, grade: 4.0 })
  })

  it('gives 1,0 for a perfect exam', () => {
    expect(scoreExam(Array.from({ length: 10 }, () => ({ answered: true, correct: true }))).grade).toBe(1.0)
  })
})
