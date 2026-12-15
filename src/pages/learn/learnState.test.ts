import { describe, expect, it } from 'vitest'
import { planLearnSession, pointsFor } from '../../lib/learn.ts'
import type { LeitnerState } from '../../lib/leitner.ts'
import { seededRng } from '../../lib/random.ts'
import type { Question } from '../../lib/schema.ts'
import {
  initLearn,
  learnReducer,
  prepareItems,
  reshuffle,
  wrongItems,
  type LearnAction,
  type LearnState,
} from './learnState.ts'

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

const today = '2026-12-15'
const run = (s: LearnState, ...actions: LearnAction[]) => actions.reduce(learnReducer, s)
const right: LearnAction = { type: 'answer', given: 0 }
const wrong: LearnAction = { type: 'answer', given: 1 }
const next: LearnAction = { type: 'next' }

describe('planLearnSession', () => {
  const questions = [mc(1), mc(2), mc(3), mc(4), mc(5), mc(6)]
  const states = new Map<string, LeitnerState>([
    ['demo-001', { box: 1, dueDate: today }],
    ['demo-002', { box: 3, dueDate: '2026-12-18' }],
    ['demo-003', { box: 2, dueDate: '2026-12-10' }],
    ['demo-004', { box: 0, dueDate: null }],
  ])

  it('asks every due question and new questions up to the allowance, new ones in file order', () => {
    const plan = planLearnSession(questions, states, today, 2, seededRng(1))
    expect(plan.due.map((q) => q.id).sort()).toEqual(['demo-001', 'demo-003'])
    expect(plan.fresh.map((q) => q.id)).toEqual(['demo-004', 'demo-005'])
    expect(plan.freshAvailable).toBe(3)
  })

  it('offers no new questions once the daily limit is used up', () => {
    expect(planLearnSession(questions, states, today, 0).fresh).toEqual([])
    expect(planLearnSession(questions, states, today, -3).fresh).toEqual([])
  })

  it('gives difficulty × 100 € per correct answer', () => {
    expect(pointsFor(mc(1, 3))).toBe(300)
  })
})

describe('learn session flow', () => {
  const items = (questions: Question[]) => prepareItems(questions, new Map(), seededRng(7))

  it('gives feedback after every answer and credits points only for correct ones', () => {
    let s = initLearn(items([mc(1, 2), numeric(2)]))
    s = run(s, right)
    expect(s.phase).toBe('feedback')
    expect(s.log.at(-1)).toMatchObject({ questionId: 'demo-001', correct: true, points: 200, round: 'main' })
    s = run(s, next, { type: 'answer', given: 5.04 })
    expect(s.log.at(-1)).toMatchObject({ correct: true, points: 200 })
    s = run(s, next)
    expect(s.phase).toBe('finished')
  })

  it('ignores answers while the feedback is shown', () => {
    const s = run(initLearn(items([mc(1), mc(2)])), right, wrong)
    expect(s.log).toHaveLength(1)
  })

  it('repeats wrong answers once at the end, without points', () => {
    let s = initLearn(items([mc(1), mc(2), mc(3)]))
    s = run(s, wrong, next, right, next, wrong, next)
    expect(s.phase).toBe('intermission')
    const repeat = reshuffle(wrongItems(s), seededRng(3))
    expect(repeat.map((i) => i.question.id)).toEqual(['demo-001', 'demo-003'])
    s = run(s, { type: 'startRepeat', items: repeat })
    expect(s).toMatchObject({ round: 'repeat', index: 0, phase: 'answering' })
    s = run(s, right, next, wrong, next)
    expect(s.phase).toBe('finished')
    expect(s.log.filter((l) => l.round === 'repeat')).toEqual([
      expect.objectContaining({ questionId: 'demo-001', correct: true, points: 0 }),
      expect.objectContaining({ questionId: 'demo-003', correct: false, points: 0 }),
    ])
  })

  it('can be finished early at any time', () => {
    const s = run(initLearn(items([mc(1), mc(2)])), right, { type: 'finish' })
    expect(s.phase).toBe('finished')
    expect(s.log).toHaveLength(1)
  })

  it('remembers the card box state at the start and shuffles MC answers', () => {
    const states = new Map<string, LeitnerState>([['demo-001', { box: 2, dueDate: today }]])
    const [a, b] = prepareItems([mc(1), numeric(2)], states, seededRng(1))
    expect(a.start).toEqual({ box: 2, dueDate: today })
    expect([...a.order].sort()).toEqual([0, 1, 2, 3])
    expect(b.order).toEqual([])
    expect(b.start).toEqual({ box: 0, dueDate: null })
  })

  it('starts finished when there is nothing to learn', () => {
    expect(initLearn([]).phase).toBe('finished')
  })
})
