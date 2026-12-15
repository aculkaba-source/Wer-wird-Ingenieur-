import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { AppDatabase, LOCAL_USER } from './db.ts'
import {
  countIntroduced,
  getBestScore,
  getKonto,
  getLastAnswered,
  getProgress,
  getRecentResults,
  getSettings,
  recordAnswer,
  saveGame,
  saveResult,
} from './repo.ts'

let db: AppDatabase

beforeEach(async () => {
  db = new AppDatabase(`test-${Math.random()}`)
  await db.open()
})

afterEach(async () => {
  await db.delete()
})

/** 15 Dec 2026, 18:00 local time */
const evening = new Date(2026, 11, 15, 18, 0)

describe('saveGame', () => {
  it('stores results and adds the winnings to the account', async () => {
    expect(await getKonto(db)).toBe(0)
    const answers = [
      { questionId: 'demo-001', subjectId: 'demo', correct: true },
      { questionId: 'demo-002', subjectId: 'demo', correct: false },
    ]
    const first = await saveGame({ mode: 'millionaire', subjectId: 'demo', score: 500, details: {}, answers }, db)
    expect(first.konto).toBe(500)
    const second = await saveGame({ mode: 'millionaire', subjectId: 'demo', score: 16_000, details: {}, answers }, db)
    expect(second.konto).toBe(16_500)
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

  it('updates the card box: correct one box further, wrong back to box 1, joker unchanged', async () => {
    await db.cardProgress.put({
      questionId: 'demo-003',
      subjectId: 'demo',
      box: 3,
      dueDate: '2026-12-15',
      introducedOn: null,
      correctCount: 2,
      wrongCount: 0,
      lastAnsweredAt: '2026-12-10T10:00:00.000Z',
      updatedAt: '2026-12-10T10:00:00.000Z',
    })
    const { changes } = await saveGame(
      {
        mode: 'millionaire',
        subjectId: 'demo',
        score: 100,
        details: {},
        answers: [
          { questionId: 'demo-001', subjectId: 'demo', correct: true },
          { questionId: 'demo-002', subjectId: 'demo', correct: true, withJoker: true },
          { questionId: 'demo-003', subjectId: 'demo', correct: false, withJoker: true },
        ],
      },
      db,
      evening,
    )
    expect(changes.map((c) => c.after)).toEqual([
      { box: 1, dueDate: '2026-12-16' },
      { box: 0, dueDate: null },
      { box: 1, dueDate: '2026-12-16' },
    ])
    expect(await db.cardProgress.get('demo-002')).toMatchObject({ box: 0, dueDate: null, correctCount: 1 })
    expect(await db.cardProgress.get('demo-003')).toMatchObject({ box: 1, correctCount: 2, wrongCount: 1 })
  })
})

describe('Lernmodus', () => {
  it('stores each answer right away and credits its points', async () => {
    const r = await recordAnswer(
      { questionId: 'demo-001', subjectId: 'demo', correct: true, points: 300, introduced: true },
      db,
      evening,
    )
    expect(r.konto).toBe(300)
    expect(r.change.after).toEqual({ box: 1, dueDate: '2026-12-16' })

    const late = new Date(2026, 11, 16, 1, 30) // after midnight: still the learning day of 15 Dec
    await recordAnswer(
      { questionId: 'demo-001', subjectId: 'demo', correct: true, points: 300, introduced: false },
      db,
      late,
    )
    expect(await db.cardProgress.get('demo-001')).toMatchObject({
      box: 2,
      dueDate: '2026-12-17',
      introducedOn: '2026-12-15',
      correctCount: 2,
    })
    expect(await getKonto(db)).toBe(600)
  })

  it('counts the new questions introduced per subject and learning day', async () => {
    const answer = (questionId: string, subjectId: string, introduced: boolean) =>
      recordAnswer({ questionId, subjectId, correct: false, points: 0, introduced }, db, evening)
    await answer('demo-001', 'demo', true)
    await answer('demo-002', 'demo', true)
    await answer('demo-003', 'demo', false)
    await answer('statik-001', 'statik', true)
    expect(await countIntroduced('demo', '2026-12-15', db)).toBe(2)
    expect(await countIntroduced('demo', '2026-12-16', db)).toBe(0)
    expect(await countIntroduced('statik', '2026-12-15', db)).toBe(1)
    expect(await getProgress('demo', db)).toHaveLength(3)
    expect(await getProgress(undefined, db)).toHaveLength(4)
  })

  it('stores session results without touching the account again', async () => {
    await saveResult({ mode: 'learn', subjectId: 'demo', score: 700, details: {} }, db)
    expect(await getKonto(db)).toBe(0)
    expect((await getRecentResults(1, db))[0]).toMatchObject({ mode: 'learn', score: 700 })
  })

  it('keeps settings when the account changes and falls back to the default limit', async () => {
    expect(await getSettings(db)).toEqual({ newPerDay: 15 })
    await db.userStats.put({ id: LOCAL_USER, konto: 0, settings: { newPerDay: 20 }, updatedAt: '' })
    await recordAnswer({ questionId: 'demo-001', subjectId: 'demo', correct: true, points: 100, introduced: true }, db)
    expect(await getSettings(db)).toEqual({ newPerDay: 20 })
    expect(await getKonto(db)).toBe(100)
  })
})

describe('database upgrade', () => {
  it('treats questions answered before phase 2 as new', async () => {
    const name = `upgrade-${Math.random()}`
    const v1 = new Dexie(name)
    v1.version(1).stores({
      gameResults: 'id, mode, subjectId, createdAt',
      cardProgress: 'questionId, subjectId',
      userStats: 'id',
    })
    await v1.table('cardProgress').put({
      questionId: 'demo-001',
      subjectId: 'demo',
      correctCount: 3,
      wrongCount: 1,
      lastAnsweredAt: '2026-12-01T10:00:00.000Z',
      updatedAt: '2026-12-01T10:00:00.000Z',
    })
    await v1.table('userStats').put({ id: LOCAL_USER, konto: 1500, updatedAt: '' })
    v1.close()

    const upgraded = new AppDatabase(name)
    expect(await upgraded.cardProgress.get('demo-001')).toMatchObject({
      box: 0,
      dueDate: null,
      introducedOn: null,
      correctCount: 3,
      wrongCount: 1,
    })
    expect(await getKonto(upgraded)).toBe(1500)
    await upgraded.delete()
  })
})
