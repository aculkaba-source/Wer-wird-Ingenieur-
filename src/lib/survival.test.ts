import { describe, expect, it } from 'vitest'
import { seededRng } from './random.ts'
import type { Question } from './schema.ts'
import { pickSurvivalQuestion, survivalLevel } from './survival.ts'

const q = (n: number, difficulty: number): Question => ({
  id: `demo-${String(n).padStart(3, '0')}`,
  type: 'numeric',
  chapter: 'K',
  difficulty,
  question: `Frage ${n}`,
  solution: n,
  unit: null,
  tolerance: 0.01,
  hint: 'h',
  explanation: 'e',
  image: null,
  source: null,
})

describe('survivalLevel', () => {
  it('rises by one every three correct answers up to 5', () => {
    expect([0, 1, 2, 3, 5, 6, 9, 12, 14, 30].map(survivalLevel)).toEqual([1, 1, 1, 2, 2, 3, 4, 5, 5, 5])
  })
})

describe('pickSurvivalQuestion', () => {
  const pool = [q(1, 1), q(2, 1), q(3, 2), q(4, 3), q(5, 5)]

  it('picks a question of the target difficulty', () => {
    const rng = seededRng(4)
    for (let i = 0; i < 20; i++) expect(pickSurvivalQuestion(pool, new Set(), 0, rng)?.difficulty).toBe(1)
    expect(pickSurvivalQuestion(pool, new Set(), 3, rng)?.id).toBe('demo-003')
  })

  it('never repeats a question and takes the nearest level when one is used up', () => {
    expect(pickSurvivalQuestion(pool, new Set(['demo-003']), 3, seededRng(5))?.difficulty).not.toBe(2)
    expect(pickSurvivalQuestion(pool, new Set(['demo-001', 'demo-002']), 0, seededRng(6))?.id).toBe('demo-003')
  })

  it('returns null when every question was asked', () => {
    expect(pickSurvivalQuestion(pool, new Set(pool.map((p) => p.id)), 4)).toBeNull()
  })
})
