import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from '../lib/settings.ts'
import { AppDatabase, LOCAL_USER } from './db.ts'
import {
  awardBadges,
  badgeRowId,
  countResults,
  getEarnedBadges,
  getSurvivalBest,
  recordRoundAnswer,
  updateRoundDetails,
  updateSettings,
  type RoundAnswerInput,
  type SurvivalDetails,
  countIntroduced,
  getBestScore,
  getKonto,
  getLastAnswered,
  getProgress,
  getRecentResults,
  finishLearnRound,
  getSettings,
  recordAnswer,
  saveGame,
  type LearnAnswerInput,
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

const learnAnswer = (a: Omit<LearnAnswerInput, 'roundId' | 'chapters' | 'planned'>, roundId = 'round-1') => ({
  ...a,
  roundId,
  chapters: [],
  planned: 10,
})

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

  it('files each answer of a round across all subjects under the subject of its question', async () => {
    await saveGame(
      {
        mode: 'millionaire',
        subjectId: 'alle',
        score: 100,
        details: {},
        answers: [
          { questionId: 'statik-001', subjectId: 'statik', correct: true },
          { questionId: 'bwl-007', subjectId: 'bwl', correct: true },
        ],
      },
      db,
    )
    expect(await db.cardProgress.get('statik-001')).toMatchObject({ subjectId: 'statik', box: 1 })
    expect(await db.cardProgress.get('bwl-007')).toMatchObject({ subjectId: 'bwl', box: 1 })
    expect((await db.gameResults.toArray()).map((r) => r.subjectId)).toEqual(['alle'])
    expect([...(await getLastAnswered('bwl', db)).keys()]).toEqual(['bwl-007'])
    expect([...(await getLastAnswered(null, db)).keys()].sort()).toEqual(['bwl-007', 'statik-001'])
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
      learnAnswer({ questionId: 'demo-001', subjectId: 'demo', correct: true, points: 300, introduced: true }),
      db,
      evening,
    )
    expect(r.konto).toBe(300)
    expect(r.change.after).toEqual({ box: 1, dueDate: '2026-12-16' })

    const late = new Date(2026, 11, 16, 1, 30) // after midnight: still the learning day of 15 Dec
    await recordAnswer(
      learnAnswer({ questionId: 'demo-001', subjectId: 'demo', correct: true, points: 300, introduced: false }),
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
      recordAnswer(learnAnswer({ questionId, subjectId, correct: false, points: 0, introduced }), db, evening)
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

  it('grows one result per round answer by answer and adds the repetition at the end', async () => {
    const answer = (questionId: string, correct: boolean, points: number) =>
      recordAnswer(learnAnswer({ questionId, subjectId: 'demo', correct, points, introduced: false }), db, evening)
    await answer('demo-001', true, 200)
    await answer('demo-002', false, 0)
    await answer('demo-003', true, 500)
    await finishLearnRound('round-1', 1, 1, db)
    const results = await getRecentResults(5, db)
    expect(results).toHaveLength(1)
    expect(results[0]).toMatchObject({
      id: 'round-1',
      mode: 'learn',
      score: 700,
      details: { answered: 3, correct: 2, planned: 10, repeated: 1, repeatedCorrect: 1 },
    })
    expect(await getKonto(db)).toBe(700)
    // a round without answers leaves no result behind
    await finishLearnRound('round-2', 1, 0, db)
    expect(await db.gameResults.count()).toBe(1)
  })

  it('queues every change for the upload', async () => {
    await recordAnswer(
      learnAnswer({ questionId: 'demo-001', subjectId: 'demo', correct: true, points: 100, introduced: true }),
      db,
    )
    const { changes } = await saveGame(
      {
        mode: 'millionaire',
        subjectId: 'demo',
        score: 50,
        details: {},
        answers: [{ questionId: 'demo-002', subjectId: 'demo', correct: true }],
      },
      db,
    )
    expect(changes).toHaveLength(1)
    const keys = (await db.outbox.toArray()).map((e) => e.key).sort()
    const millionaire = (await db.gameResults.toArray()).find((r) => r.mode === 'millionaire')!
    expect(keys).toEqual(
      [
        'card_progress/demo-001',
        'card_progress/demo-002',
        'game_results/round-1',
        `game_results/${millionaire.id}`,
      ].sort(),
    )
  })

  it('reads stored settings and falls back to the default limit', async () => {
    expect((await getSettings(db)).newPerDay).toBe(15)
    await db.userStats.put({ id: LOCAL_USER, konto: 0, settings: { newPerDay: 20 }, updatedAt: '' })
    await recordAnswer(
      learnAnswer({ questionId: 'demo-001', subjectId: 'demo', correct: true, points: 100, introduced: true }),
      db,
    )
    expect((await getSettings(db)).newPerDay).toBe(20)
    expect(await getKonto(db)).toBe(100)
  })
})

describe('settings', () => {
  it('stores changes, keeps the other values and queues them for the upload', async () => {
    await db.userStats.put({ id: LOCAL_USER, konto: 42, settings: { newPerDay: 20 }, updatedAt: '' })
    const saved = await updateSettings({ examDates: { statik: '2027-02-10' } }, db, evening)
    expect(saved).toEqual({ ...DEFAULT_SETTINGS, newPerDay: 20, examDates: { statik: '2027-02-10' } })
    expect(await getSettings(db)).toEqual(saved)
    expect((await db.userStats.get(LOCAL_USER))?.konto).toBe(42)
    expect((await db.userStats.get(LOCAL_USER))?.updatedAt).toBe(evening.toISOString())
    expect(await db.outbox.get('user_stats/local')).toBeDefined()
  })

  it('ignores invalid values', async () => {
    const saved = await updateSettings({ newPerDay: -3, examMinutesPerQuestion: 3 }, db)
    expect(saved.newPerDay).toBe(DEFAULT_SETTINGS.newPerDay)
    expect(saved.examMinutesPerQuestion).toBe(3)
  })
})

describe('Survival and Schwächen-Training', () => {
  const survivalAnswer = (questionId: string, correct: boolean): RoundAnswerInput<SurvivalDetails> => ({
    roundId: 'run-1',
    mode: 'survival',
    questionId,
    subjectId: 'demo',
    correct,
    points: correct ? 200 : 0,
    initial: { chapters: [], answered: 0, correct: 0, outcome: null },
    update: (d) => ({
      ...d,
      answered: d.answered + 1,
      correct: d.correct + (correct ? 1 : 0),
      outcome: correct ? null : 'wrong',
    }),
  })

  it('grows a run answer by answer and remembers the best run', async () => {
    expect(await getSurvivalBest('demo', db)).toBe(0)
    await recordRoundAnswer(survivalAnswer('demo-001', true), db, evening)
    await recordRoundAnswer(survivalAnswer('demo-002', true), db, evening)
    const { konto, change } = await recordRoundAnswer(survivalAnswer('demo-003', false), db, evening)
    expect(konto).toBe(400)
    expect(change.after.box).toBe(1)
    const run = await db.gameResults.get('run-1')
    expect(run).toMatchObject({ mode: 'survival', score: 400 })
    expect(run?.details).toEqual({ chapters: [], answered: 3, correct: 2, outcome: 'wrong' })
    expect(await getSurvivalBest('demo', db)).toBe(2)
    expect(await getSurvivalBest('statik', db)).toBe(0)

    await updateRoundDetails<SurvivalDetails>('run-1', (d) => ({ ...d, outcome: 'quit' }), db)
    expect((await db.gameResults.get('run-1'))?.details).toMatchObject({ outcome: 'quit' })
  })

  it('stores Schwächen-Training rounds with their own mode', async () => {
    await recordAnswer(
      {
        ...learnAnswer({ questionId: 'demo-001', subjectId: 'demo', correct: true, points: 100, introduced: false }),
        mode: 'weakness',
      },
      db,
    )
    expect((await db.gameResults.get('round-1'))?.mode).toBe('weakness')
  })
})

describe('badges', () => {
  it('stores each badge once and keeps it out of the round lists and the balance', async () => {
    await saveGame({ mode: 'millionaire', subjectId: 'demo', score: 500, details: {}, answers: [] }, db)
    expect(await awardBadges([{ id: 'first-round' }, { id: 'half-demo', subjectId: 'demo' }], db, evening)).toEqual([
      'first-round',
      'half-demo',
    ])
    expect(await awardBadges([{ id: 'first-round' }], db)).toEqual([])
    const earned = await getEarnedBadges(db)
    expect([...earned.keys()]).toEqual(['first-round', 'half-demo'])
    expect(earned.get('first-round')).toBe(evening.toISOString())
    expect(await getKonto(db)).toBe(500)
    expect(await countResults(db)).toBe(1)
    expect(await getRecentResults(5, db)).toHaveLength(1)
    expect(await db.outbox.get(`game_results/${badgeRowId('first-round')}`)).toBeDefined()
  })
})

describe('database upgrade', () => {
  const v1Stores = {
    gameResults: 'id, mode, subjectId, createdAt',
    cardProgress: 'questionId, subjectId',
    userStats: 'id',
  }

  it('treats questions answered before phase 2 as new and keeps the balance', async () => {
    const name = `upgrade-${Math.random()}`
    const v1 = new Dexie(name)
    v1.version(1).stores(v1Stores)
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

  it('turns the balance into the sum of all rounds, keeping what no round accounts for', async () => {
    const name = `upgrade-${Math.random()}`
    const v2 = new Dexie(name)
    v2.version(1).stores(v1Stores)
    v2.version(2).stores({})
    const createdAt = '2026-12-15T10:00:00.000Z'
    await v2.table('gameResults').bulkPut([
      { id: 'a', mode: 'millionaire', subjectId: 'demo', score: 500, details: {}, createdAt },
      { id: 'b', mode: 'learn', subjectId: 'demo', score: 300, details: {}, createdAt },
    ])
    // 200 € came from a Lernmodus round that was left without finishing it
    await v2.table('userStats').put({ id: LOCAL_USER, konto: 1000, updatedAt: '' })
    v2.close()

    const upgraded = new AppDatabase(name)
    expect(await getKonto(upgraded)).toBe(1000)
    expect(await upgraded.gameResults.get('a')).toMatchObject({ updatedAt: createdAt })
    const carryover = (await upgraded.gameResults.toArray()).find((r) => r.mode === 'carryover')
    expect(carryover).toMatchObject({ score: 200 })
    // the carryover is no round: not listed and not counted
    expect((await getRecentResults(5, upgraded)).map((r) => r.id)).toEqual(['b', 'a'])
    await upgraded.delete()
  })

  it('adds no carryover when the rounds already explain the balance', async () => {
    const name = `upgrade-${Math.random()}`
    const v2 = new Dexie(name)
    v2.version(1).stores(v1Stores)
    v2.version(2).stores({})
    await v2
      .table('gameResults')
      .put({ id: 'a', mode: 'millionaire', subjectId: 'demo', score: 500, details: {}, createdAt: '2026-12-15' })
    await v2.table('userStats').put({ id: LOCAL_USER, konto: 500, updatedAt: '' })
    v2.close()

    const upgraded = new AppDatabase(name)
    expect(await upgraded.gameResults.count()).toBe(1)
    await upgraded.delete()
  })
})
