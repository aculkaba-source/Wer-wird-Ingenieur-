import { describe, expect, it } from 'vitest'
import {
  MAX_STAGES,
  PRIZE_LADDER,
  prizeForStage,
  prizeOnQuit,
  prizeOnWrong,
  selectMillionaireQuestions,
  selectMixedMillionaireQuestions,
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

/** a subject with `perLevel[i]` questions of difficulty i + 1, ids "<subject>-001" … */
const subjectPool = (subject: string, perLevel: number[]): Question[] =>
  pool(perLevel).map((x) => ({ ...x, id: x.id.replace('demo', subject) }))
const subjectOf = (x: Question) => x.id.split('-')[0]
const count = (items: string[]) => items.reduce<Record<string, number>>((m, k) => ({ ...m, [k]: (m[k] ?? 0) + 1 }), {})

describe('selectMixedMillionaireQuestions', () => {
  const five = ['bwl', 'chemie', 'konstruktion', 'statik', 'wt'].map((id, i) =>
    subjectPool(id, [20 * (i + 1), 20 * (i + 1), 20 * (i + 1), 20 * (i + 1), 20 * (i + 1)]),
  )

  it('spreads 15 questions evenly over five subjects, however many questions each has', () => {
    for (const seed of [1, 2, 3]) {
      const picked = selectMixedMillionaireQuestions(five, new Map(), seededRng(seed))
      expect(picked).toHaveLength(15)
      expect(picked.map((x) => x.difficulty)).toEqual([1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5])
      expect(Object.values(count(picked.map(subjectOf)))).toEqual([3, 3, 3, 3, 3])
      expect(new Set(picked.map((x) => x.id)).size).toBe(15)
    }
  })

  it('gives each subject questions of different difficulty', () => {
    const picked = selectMixedMillionaireQuestions(five, new Map(), seededRng(4))
    for (const id of ['bwl', 'chemie', 'konstruktion', 'statik', 'wt']) {
      const levels = picked.filter((x) => subjectOf(x) === id).map((x) => x.difficulty)
      expect(new Set(levels).size).toBe(3)
    }
  })

  it('changes which subject starts from game to game', () => {
    const first = new Set(
      [1, 2, 3, 4, 5, 6, 7, 8].map((seed) =>
        subjectOf(selectMixedMillionaireQuestions(five, new Map(), seededRng(seed))[0]),
      ),
    )
    expect(first.size).toBeGreaterThan(1)
  })

  it('lets the other subjects fill in when one runs out', () => {
    const picked = selectMixedMillionaireQuestions(
      [subjectPool('a', [1, 1]), subjectPool('b', [10, 10, 10, 10, 10]), []],
      new Map(),
      seededRng(5),
    )
    expect(picked).toHaveLength(15)
    expect(count(picked.map(subjectOf))).toEqual({ a: 2, b: 13 })
  })

  it('uses all questions when there are fewer than 15, and nothing without questions', () => {
    expect(selectMixedMillionaireQuestions([subjectPool('a', [2]), subjectPool('b', [0, 3])])).toHaveLength(5)
    expect(selectMixedMillionaireQuestions([[], []])).toEqual([])
  })

  it('prefers questions that were not answered for a long time', () => {
    // 5 subjects with 4 easy questions each: 3 per subject are asked, the most recently answered one is left out
    const pools = ['a', 'b', 'c', 'd', 'e'].map((id) => subjectPool(id, [4]))
    const last = new Map(pools.flatMap((p) => [[p[0].id, 9000] as const, [p[1].id, 5000] as const]))
    const picked = selectMixedMillionaireQuestions(pools, last, seededRng(6)).map((x) => x.id)
    expect(picked).toHaveLength(15)
    expect(picked.filter((id) => id.endsWith('-001'))).toEqual([])
  })

  it('does not ask the subjects in a fixed rotation', () => {
    // a fixed rotation of 5 subjects would repeat every 5 questions
    const rotation = (seed: number) => {
      const subjects = selectMixedMillionaireQuestions(five, new Map(), seededRng(seed)).map(subjectOf)
      return subjects.slice(0, 10).every((id, i) => id === subjects[i + 5])
    }
    expect([1, 2, 3, 4, 5, 6].filter(rotation).length).toBeLessThan(6)
  })
})
