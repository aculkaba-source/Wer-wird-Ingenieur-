import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import type { GameResult } from '../db/db.ts'
import { computeMotivation } from './useMotivation.ts'

const round = (
  mode: GameResult['mode'],
  score: number,
  details: unknown,
  createdAt: string,
  id = `${mode}-${createdAt}`,
) => ({ id, mode, subjectId: 'demo', score, details, createdAt, updatedAt: createdAt }) as GameResult

const subjects = [{ id: 'demo', name: 'Demo', questionIds: ['demo-001', 'demo-002'] }]

describe('computeMotivation', () => {
  it('derives account, streak and badges from the stored rounds', () => {
    const results = [
      round('millionaire', 1_000_000, { answers: new Array(15).fill({}) }, '2026-12-14T09:00:00.000Z'),
      round('exam', 1500, { count: 10, correct: 10, answered: 10 }, '2026-12-15T09:00:00.000Z'),
      round('survival', 600, { correct: 4, answered: 5 }, '2026-12-15T10:00:00.000Z'),
      round('carryover', 300, {}, '1970-01-01T00:00:00.000Z'),
      round('badge', 0, { badge: 'first-round' }, '2026-12-14T09:01:00.000Z', 'badge:first-round'),
    ]
    const m = computeMotivation(
      results,
      new Map([['demo-001', { box: 5, dueDate: '2027-01-01' }]]),
      subjects,
      '2026-12-15',
    )
    expect(m.konto).toBe(1_002_400)
    expect(m.goal).toBe(2_000_000)
    expect(m.roundsPlayed).toBe(3)
    expect(m.totalAnswers).toBe(30)
    expect(m.streak).toMatchObject({ current: 2, today: 15, todayDone: true })
    const earned = m.badges.filter((b) => b.earned).map((b) => b.id)
    expect(earned).toEqual(['first-round', 'konto-1m', 'millionaire', 'perfect-exam', 'half-demo'])
    expect(m.badges.find((b) => b.id === 'first-round')?.earnedAt).toBe('2026-12-14T09:01:00.000Z')
    expect(m.badges.find((b) => b.id === 'konto-1m')?.earnedAt).toBeNull()
    expect(m.earnedCount).toBe(5)
  })

  it('keeps a stored badge even if its condition no longer holds', () => {
    const results = [round('badge', 0, { badge: 'master-demo' }, '2026-12-14T09:01:00.000Z', 'badge:master-demo')]
    const m = computeMotivation(results, new Map(), subjects, '2026-12-15')
    expect(m.badges.find((b) => b.id === 'master-demo')).toMatchObject({ reached: false, earned: true })
  })
})
