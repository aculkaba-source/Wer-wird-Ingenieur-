import { describe, expect, it } from 'vitest'
import { seededRng } from './random.ts'
import type { Question } from './schema.ts'
import { errorRate, selectWeakQuestions, type WeaknessStats } from './weakness.ts'

const q = (n: number): Question => ({
  id: `demo-${String(n).padStart(3, '0')}`,
  type: 'mc',
  chapter: 'K',
  difficulty: 1,
  question: `Frage ${n}`,
  answers: ['a', 'b', 'c', 'd'],
  correct: 0,
  hint: 'h',
  explanation: 'e',
  image: null,
  source: null,
})

const stats = (box: number, correctCount: number, wrongCount: number): WeaknessStats => ({
  box,
  correctCount,
  wrongCount,
  lastAnsweredAt: '2026-12-15T10:00:00.000Z',
})

describe('selectWeakQuestions', () => {
  const questions = Array.from({ length: 8 }, (_, i) => q(i + 1))
  const map = new Map<string, WeaknessStats>([
    ['demo-001', stats(1, 0, 3)], // box 1, 100 % wrong
    ['demo-002', stats(2, 3, 1)], // box 2, 25 % wrong
    ['demo-003', stats(4, 1, 3)], // box 4 but 75 % wrong
    ['demo-004', stats(5, 5, 0)], // mastered, never wrong
    ['demo-005', stats(3, 4, 0)], // box 3, never wrong
    ['demo-006', stats(1, 1, 1)], // box 1, 50 % wrong
    // demo-007, demo-008: never answered
  ])

  it('takes box 1–2 first, then other questions with mistakes, highest error rate first', () => {
    const ranked = selectWeakQuestions(questions, map, 3, () => 0.999)
    // shuffled with a fixed generator that keeps the order: only the selection matters here
    expect(new Set(ranked.map((r) => r.id))).toEqual(new Set(['demo-001', 'demo-006', 'demo-002']))
    const all = selectWeakQuestions(questions, map, 20, seededRng(1))
    expect(new Set(all.map((r) => r.id))).toEqual(new Set(['demo-001', 'demo-002', 'demo-003', 'demo-006']))
  })

  it('returns nothing without mistakes', () => {
    expect(selectWeakQuestions(questions, new Map([['demo-004', stats(5, 2, 0)]]))).toEqual([])
  })

  it('computes error rates', () => {
    expect(errorRate(stats(1, 1, 3))).toBe(0.75)
    expect(errorRate(stats(0, 0, 0))).toBe(0)
  })
})
