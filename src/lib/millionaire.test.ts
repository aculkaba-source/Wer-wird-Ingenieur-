import { describe, expect, it } from 'vitest'
import {
  MAX_STAGES,
  PRIZE_LADDER,
  prizeForStage,
  prizeOnQuit,
  prizeOnWrong,
  selectMillionaireQuestions,
  targetDifficulty,
} from './millionaire.ts'
import { seededRng } from './random.ts'
import type { Question } from './schema.ts'

const q = (n: number, difficulty: number, chapter = 'K'): Question => ({
  id: `demo-${String(n).padStart(3, '0')}`,
  type: 'mc',
  chapter,
  difficulty,
  question: `Frage ${n}`,
  answers: ['a', 'b', 'c', 'd'],
  correct: 0,
  hint: 'h',
  explanation: 'e',
  image: null,
  source: null,
})

/** n questions per difficulty level */
const pool = (perLevel: number[]): Question[] => {
  const out: Question[] = []
  let n = 1
  perLevel.forEach((count, i) => {
    for (let k = 0; k < count; k++) out.push(q(n++, i + 1))
  })
  return out
}

describe('prize ladder', () => {
  it('has 15 stages ending at one million', () => {
    expect(PRIZE_LADDER).toHaveLength(15)
    expect(prizeForStage(15)).toBe(1_000_000)
    expect(prizeForStage(0)).toBe(0)
  })

  it('maps stages to difficulty levels', () => {
    expect([1, 3, 4, 6, 7, 9, 10, 12, 13, 15].map(targetDifficulty)).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 5, 5])
  })

  it('keeps the current prize when quitting', () => {
    expect(prizeOnQuit(0)).toBe(0)
    expect(prizeOnQuit(4)).toBe(300)
    expect(prizeOnQuit(12)).toBe(64_000)
  })

  it('falls back to the last safety stage after a wrong answer', () => {
    expect(prizeOnWrong(0)).toBe(0)
    expect(prizeOnWrong(4)).toBe(0)
    expect(prizeOnWrong(5)).toBe(500)
    expect(prizeOnWrong(9)).toBe(500)
    expect(prizeOnWrong(10)).toBe(16_000)
    expect(prizeOnWrong(14)).toBe(16_000)
  })
})

describe('selectMillionaireQuestions', () => {
  it('picks 15 questions with three per difficulty level when enough exist', () => {
    const selected = selectMillionaireQuestions(pool([5, 5, 5, 5, 5]), new Map(), seededRng(1))
    expect(selected).toHaveLength(MAX_STAGES)
    expect(selected.map((x) => x.difficulty)).toEqual([1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5])
    expect(new Set(selected.map((x) => x.id)).size).toBe(15)
  })

  it('uses the nearest difficulty when a level is missing and keeps difficulty rising', () => {
    const selected = selectMillionaireQuestions(pool([6, 6, 0, 6, 0]), new Map(), seededRng(2))
    expect(selected).toHaveLength(15)
    const levels = selected.map((x) => x.difficulty)
    expect(levels).toEqual([...levels].sort((a, b) => a - b))
    expect(levels.slice(0, 3)).toEqual([1, 1, 1])
    expect(levels.slice(-3)).toEqual([4, 4, 4])
  })

  it('prefers questions that were not answered for a long time', () => {
    const p = pool([4, 3, 3, 3, 3])
    const now = Date.now()
    // demo-001 was answered recently, the others never or long ago
    const last = new Map([
      ['demo-001', now],
      ['demo-002', now - 1000],
    ])
    for (let seed = 0; seed < 20; seed++) {
      const ids = selectMillionaireQuestions(p, last, seededRng(seed)).map((x) => x.id)
      expect(ids).not.toContain('demo-001')
      expect(ids).toContain('demo-003')
      expect(ids).toContain('demo-004')
    }
  })

  it('returns a shorter game when the pool has fewer than 15 questions', () => {
    const selected = selectMillionaireQuestions(pool([2, 0, 3, 1, 2]), new Map(), seededRng(3))
    expect(selected).toHaveLength(8)
    expect(selected.map((x) => x.difficulty)).toEqual([1, 1, 3, 3, 3, 4, 5, 5])
  })

  it('returns nothing for an empty pool', () => {
    expect(selectMillionaireQuestions([], new Map())).toEqual([])
  })

  it('varies the selection between games', () => {
    const p = pool([10, 10, 10, 10, 10])
    const a = selectMillionaireQuestions(p, new Map(), seededRng(10)).map((x) => x.id)
    const b = selectMillionaireQuestions(p, new Map(), seededRng(11)).map((x) => x.id)
    expect(a).not.toEqual(b)
  })
})
