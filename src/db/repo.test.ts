import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { AppDatabase } from './db.ts'
import { getBestScore, getKonto, getLastAnswered, getRecentResults, saveGame } from './repo.ts'

let db: AppDatabase

beforeEach(async () => {
  db = new AppDatabase(`test-${Math.random()}`)
  await db.open()
})

afterEach(async () => {
  await db.delete()
})

describe('saveGame', () => {
  it('stores results and adds the winnings to the account', async () => {
    expect(await getKonto(db)).toBe(0)
    const answers = [
      { questionId: 'demo-001', subjectId: 'demo', correct: true },
      { questionId: 'demo-002', subjectId: 'demo', correct: false },
    ]
    expect(await saveGame({ mode: 'millionaire', subjectId: 'demo', score: 500, details: {}, answers }, db)).toBe(500)
    expect(await saveGame({ mode: 'millionaire', subjectId: 'demo', score: 16_000, details: {}, answers }, db)).toBe(
      16_500,
    )
    expect(await getKonto(db)).toBe(16_500)

    const recent = await getRecentResults(5, db)
    expect(recent).toHaveLength(2)
    expect(await getBestScore('demo', 'millionaire', db)).toBe(16_000)
    expect(await getBestScore('statik', 'millionaire', db)).toBeNull()
  })

  it('counts answers per question and remembers when they were answered', async () => {
    const answers = [{ questionId: 'demo-001', subjectId: 'demo', correct: true }]
    await saveGame({ mode: 'millionaire', subjectId: 'demo', score: 0, details: {}, answers }, db)
    await saveGame(
      { mode: 'millionaire', subjectId: 'demo', score: 0, details: {}, answers: [{ ...answers[0], correct: false }] },
      db,
    )
    const row = await db.cardProgress.get('demo-001')
    expect(row).toMatchObject({ correctCount: 1, wrongCount: 1, subjectId: 'demo' })
    const last = await getLastAnswered('demo', db)
    expect(last.get('demo-001')).toBeGreaterThan(Date.now() - 10_000)
    expect((await getLastAnswered('statik', db)).size).toBe(0)
  })
})
