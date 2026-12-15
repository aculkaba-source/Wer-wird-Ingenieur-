import { describe, expect, it } from 'vitest'
import type { Question } from '../../lib/schema.ts'
import { gameReducer, initGame, prepareGame, type GameAction, type GameState } from './gameState.ts'

const mc = (n: number, difficulty = 1): Question => ({
  id: `demo-${String(n).padStart(3, '0')}`,
  type: 'mc',
  chapter: 'K',
  difficulty,
  question: `Frage ${n}`,
  answers: ['richtig', 'falsch 1', 'falsch 2', 'falsch 3'],
  correct: 0,
  hint: 'Tipp',
  explanation: 'Erklärung',
  image: null,
  source: null,
})

const numeric = (n: number): Question => ({
  id: `demo-${String(n).padStart(3, '0')}`,
  type: 'numeric',
  chapter: 'K',
  difficulty: 2,
  question: `Rechne ${n}`,
  solution: 5,
  unit: 'kN',
  tolerance: 0.01,
  hint: 'Tipp',
  explanation: 'Erklärung',
  image: null,
  source: null,
})

const run = (s: GameState, ...actions: GameAction[]) => actions.reduce(gameReducer, s)
const answerRight: GameAction[] = [{ type: 'select', answer: 0 }, { type: 'lock' }, { type: 'reveal' }]
const game = (questions: Question[]) => initGame(prepareGame(questions))

describe('millionaire game flow', () => {
  it('shuffles MC answers once per game and keeps every answer', () => {
    const items = prepareGame([mc(1), numeric(2)])
    expect([...items[0].order].sort()).toEqual([0, 1, 2, 3])
    expect(items[1].order).toEqual([])
  })

  it('needs a selection before logging in and reveals only after locking', () => {
    let s = game([mc(1), mc(2)])
    s = run(s, { type: 'lock' })
    expect(s.phase).toBe('answering')
    s = run(s, { type: 'select', answer: 2 }, { type: 'select', answer: 0 }, { type: 'lock' })
    expect(s.phase).toBe('locked')
    expect(run(s, { type: 'select', answer: 1 }).selection).toBe(0) // locked answers cannot change
    s = run(s, { type: 'reveal' })
    expect(s.phase).toBe('revealed')
    expect(s.log[0]).toMatchObject({ questionId: 'demo-001', correct: true, stage: 1 })
    s = run(s, { type: 'next' })
    expect(s).toMatchObject({ index: 1, phase: 'answering', selection: null })
  })

  it('wins the top prize after answering every question of a full game', () => {
    let s = game(Array.from({ length: 15 }, (_, i) => mc(i + 1)))
    for (let i = 0; i < 14; i++) s = run(s, ...answerRight, { type: 'next' })
    s = run(s, ...answerRight)
    expect(s.outcome).toBe('won')
    expect(s.prize).toBe(1_000_000)
    expect(run(s, { type: 'next' }).index).toBe(14) // no question after the last one
    expect(run(s, { type: 'finish' }).phase).toBe('finished')
  })

  it('ends a shorter game with the prize of its last stage', () => {
    let s = game([mc(1), mc(2), mc(3)])
    s = run(s, ...answerRight, { type: 'next' }, ...answerRight, { type: 'next' }, ...answerRight)
    expect(s.outcome).toBe('won')
    expect(s.prize).toBe(200)
  })

  it('falls back to the safety stage after a wrong answer', () => {
    let s = game(Array.from({ length: 15 }, (_, i) => mc(i + 1)))
    for (let i = 0; i < 7; i++) s = run(s, ...answerRight, { type: 'next' })
    s = run(s, { type: 'select', answer: 3 }, { type: 'lock' }, { type: 'reveal' })
    expect(s.outcome).toBe('wrong')
    expect(s.prize).toBe(500)
    expect(s.log.at(-1)).toMatchObject({ correct: false, given: 3, stage: 8 })
  })

  it('keeps the current prize when quitting', () => {
    let s = game(Array.from({ length: 15 }, (_, i) => mc(i + 1)))
    for (let i = 0; i < 4; i++) s = run(s, ...answerRight, { type: 'next' })
    s = run(s, { type: 'quit' })
    expect(s).toMatchObject({ phase: 'finished', outcome: 'quit', prize: 300 })
    expect(s.log).toHaveLength(4)
  })

  it('checks numeric answers with tolerance', () => {
    let s = game([numeric(1), numeric(2)])
    s = run(s, { type: 'lock', numericValue: 5.04 }, { type: 'reveal' })
    expect(s.log[0].correct).toBe(true)
    s = run(s, { type: 'next' }, { type: 'lock', numericValue: 4.5 }, { type: 'reveal' })
    expect(s.outcome).toBe('wrong')
    expect(s.prize).toBe(0)
  })

  it('allows every joker once per game and records it on the question', () => {
    let s = game([mc(1), mc(2)])
    s = run(s, { type: 'select', answer: 2 }, { type: 'fiftyFifty', removed: [2, 3] })
    expect(s.removed).toEqual([2, 3])
    expect(s.selection).toBeNull() // the selected answer was removed
    expect(run(s, { type: 'select', answer: 3 }).selection).toBeNull()
    s = run(s, { type: 'phone' }, { type: 'audience', result: { kind: 'mc', votes: [70, 30, 0, 0] } })
    expect(s.available).toEqual({ fiftyFifty: false, audience: false, phone: false })
    s = run(s, ...answerRight)
    expect(s.log[0].jokers).toEqual(['fiftyFifty', 'phone', 'audience'])
    s = run(s, { type: 'next' })
    expect(s.removed).toEqual([])
    expect(s.phoneHint).toBe(false)
    expect(run(s, { type: 'phone' }).phoneHint).toBe(false) // already used
  })

  it('keeps 50:50 available when the question is numeric', () => {
    let s = game([numeric(1), mc(2)])
    s = run(s, { type: 'fiftyFifty', removed: [1, 2] })
    expect(s.available.fiftyFifty).toBe(true)
    s = run(
      s,
      { type: 'lock', numericValue: 5 },
      { type: 'reveal' },
      { type: 'next' },
      { type: 'fiftyFifty', removed: [1, 2] },
    )
    expect(s.available.fiftyFifty).toBe(false)
  })

  it('does not allow jokers or quitting while an answer is locked', () => {
    let s = game([mc(1), mc(2)])
    s = run(s, { type: 'select', answer: 0 }, { type: 'lock' }, { type: 'phone' }, { type: 'quit' })
    expect(s.phase).toBe('locked')
    expect(s.available.phone).toBe(true)
  })
})
