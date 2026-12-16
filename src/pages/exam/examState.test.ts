import { describe, expect, it } from 'vitest'
import { seededRng } from '../../lib/random.ts'
import type { Question } from '../../lib/schema.ts'
import {
  answeredCount,
  evaluateExam,
  examReducer,
  restoreExam,
  serializeExam,
  startExam,
  type ExamState,
} from './examState.ts'

const mc = (n: number, difficulty = 1): Question => ({
  id: `demo-${String(n).padStart(3, '0')}`,
  type: 'mc',
  chapter: 'K',
  difficulty,
  question: `Frage ${n}`,
  answers: ['a', 'b', 'c', 'd'],
  correct: 2,
  hint: 'h',
  explanation: 'e',
  image: null,
  source: null,
})

const numeric = (n: number, solution: number): Question => ({
  id: `demo-${String(n).padStart(3, '0')}`,
  type: 'numeric',
  chapter: 'K',
  difficulty: 3,
  question: `Frage ${n}`,
  solution,
  unit: 'kN',
  tolerance: 0.01,
  hint: 'h',
  explanation: 'e',
  image: null,
  source: null,
})

const questions = [mc(1, 2), numeric(2, 5), mc(3, 4)]
const start = 1_000_000

const run = (s: ExamState, ...actions: Parameters<typeof examReducer>[1][]) => actions.reduce(examReducer, s)

describe('exam state', () => {
  it('sets the deadline from the time per question', () => {
    const s = startExam('demo', [], questions, 2, start, seededRng(1))
    expect(s.deadline - s.startedAt).toBe(3 * 2 * 60_000)
    expect(s.items.map((i) => i.order.length)).toEqual([4, 0, 4])
  })

  it('records answers, allows changing them and grades at the end', () => {
    let s = startExam('demo', [], questions, 2, start, seededRng(1))
    s = run(
      s,
      { type: 'select', answer: 1 },
      { type: 'select', answer: 2 },
      { type: 'go', index: 1 },
      { type: 'input', text: '5,02' },
      { type: 'go', index: 2 },
      { type: 'select', answer: 0 },
      { type: 'select', answer: 0 },
    )
    expect(s.given).toEqual([2, 5.02, null])
    expect(answeredCount(s)).toBe(2)

    s = examReducer(s, { type: 'finish', at: start + 90_000, timedOut: false })
    const outcome = evaluateExam(s)
    expect(outcome.score).toMatchObject({ total: 3, answered: 2, correct: 2, grade: 3.0 })
    expect(Math.round(outcome.score.percent)).toBe(67)
    expect(outcome.points).toBe(200 + 300)
    expect(outcome.durationMs).toBe(90_000)
    expect(outcome.entries[2]).toEqual({ questionId: 'demo-003', given: null, correct: false })

    // nothing changes after handing in
    expect(examReducer(s, { type: 'select', answer: 2 })).toBe(s)
  })

  it('does not count invalid numbers and caps the time at the deadline', () => {
    let s = startExam('demo', [], [numeric(2, 5)], 1, start)
    s = run(s, { type: 'input', text: '5 kN' })
    expect(s.given).toEqual([null])
    s = examReducer(s, { type: 'finish', at: start + 999_999, timedOut: true })
    expect(evaluateExam(s).durationMs).toBe(60_000)
  })

  it('survives closing the app', () => {
    let s = startExam('demo', ['K'], questions, 2, start, seededRng(3))
    s = run(s, { type: 'select', answer: 2 }, { type: 'go', index: 1 }, { type: 'input', text: '4,9' })
    const restored = restoreExam(serializeExam(s), questions)
    expect(restored).toEqual(s)
    expect(restoreExam(serializeExam(s), questions.slice(0, 2))).toBeNull()
    expect(restoreExam('kaputt', questions)).toBeNull()
    expect(restoreExam(null, questions)).toBeNull()
  })
})
