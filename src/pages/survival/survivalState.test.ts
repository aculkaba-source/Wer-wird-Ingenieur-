import { describe, expect, it } from 'vitest'
import type { Question } from '../../lib/schema.ts'
import { currentLevel, initSurvival, runLength, survivalReducer, toItem } from './survivalState.ts'

const mc = (n: number, difficulty = 1): Question => ({
  id: `demo-${String(n).padStart(3, '0')}`,
  type: 'mc',
  chapter: 'K',
  difficulty,
  question: `Frage ${n}`,
  answers: ['a', 'b', 'c', 'd'],
  correct: 1,
  hint: 'h',
  explanation: 'e',
  image: null,
  source: null,
})

describe('survival state', () => {
  it('goes on while the answers are right and ends with the first mistake', () => {
    let s = initSurvival(toItem(mc(1)))
    s = survivalReducer(s, { type: 'answer', given: 1 })
    expect(s.phase).toBe('feedback')
    expect(s.log[0]).toEqual({ questionId: 'demo-001', given: 1, correct: true, points: 100 })
    s = survivalReducer(s, { type: 'next', item: toItem(mc(2, 2)) })
    s = survivalReducer(s, { type: 'answer', given: 1 })
    s = survivalReducer(s, { type: 'next', item: toItem(mc(3)) })
    s = survivalReducer(s, { type: 'answer', given: 0 })
    expect(s).toMatchObject({ phase: 'feedback', outcome: 'wrong' })
    expect(runLength(s)).toBe(2)
    // no quitting after a mistake: the run is over
    expect(survivalReducer(s, { type: 'quit' })).toBe(s)
    s = survivalReducer(s, { type: 'next', item: toItem(mc(4)) })
    expect(s).toMatchObject({ phase: 'finished', outcome: 'wrong' })
  })

  it('ends when no question is left or the player quits', () => {
    let s = survivalReducer(initSurvival(toItem(mc(1))), { type: 'answer', given: 1 })
    expect(survivalReducer(s, { type: 'next', item: null })).toMatchObject({ phase: 'finished', outcome: 'exhausted' })
    s = survivalReducer(s, { type: 'quit' })
    expect(s).toMatchObject({ phase: 'finished', outcome: 'quit' })
    expect(initSurvival(null)).toMatchObject({ phase: 'finished', outcome: 'exhausted' })
  })

  it('raises the level every three correct answers', () => {
    let s = initSurvival(toItem(mc(1)))
    for (let i = 2; i <= 4; i++) {
      s = survivalReducer(s, { type: 'answer', given: 1 })
      s = survivalReducer(s, { type: 'next', item: toItem(mc(i)) })
    }
    expect(runLength(s)).toBe(3)
    expect(currentLevel(s)).toBe(2)
  })
})
