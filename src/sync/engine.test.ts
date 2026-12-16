import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { AppDatabase, LOCAL_USER } from '../db/db.ts'
import { getKonto, recordAnswer, saveGame } from '../db/repo.ts'
import { attachUser, clearLocalState, detachUser, getSyncMeta, PAGE_SIZE, pendingChanges, syncOnce } from './engine.ts'
import { FakeRemote } from './fakeRemote.ts'

const USER = '11111111-1111-1111-1111-111111111111'
const OTHER = '22222222-2222-2222-2222-222222222222'

let ipad: AppDatabase
let iphone: AppDatabase
let remote: FakeRemote

beforeEach(async () => {
  ipad = new AppDatabase(`ipad-${Math.random()}`)
  iphone = new AppDatabase(`iphone-${Math.random()}`)
  await Promise.all([ipad.open(), iphone.open()])
  remote = new FakeRemote()
})

afterEach(async () => {
  await Promise.all([ipad.delete(), iphone.delete()])
})

const millionaire = (db: AppDatabase, score: number, questionId: string, correct: boolean, at: Date) =>
  saveGame(
    {
      mode: 'millionaire',
      subjectId: 'demo',
      score,
      details: {},
      answers: [{ questionId, subjectId: 'demo', correct }],
    },
    db,
    at,
  )

const learn = (db: AppDatabase, questionId: string, correct: boolean, points: number, at: Date, roundId = 'r') =>
  recordAnswer(
    { roundId, chapters: [], planned: 5, questionId, subjectId: 'demo', correct, points, introduced: true },
    db,
    at,
  )

const day = (d: number, h = 18) => new Date(2026, 11, d, h, 0)

describe('first sign-in', () => {
  it('uploads everything stored on the device before', async () => {
    await millionaire(ipad, 500, 'demo-001', true, day(14))
    await learn(ipad, 'demo-002', true, 200, day(14))
    await ipad.userStats.put({ id: LOCAL_USER, settings: { newPerDay: 20 }, updatedAt: day(14).toISOString() })
    await ipad.outbox.clear() // as if the changes were made before phase 3

    await attachUser(ipad, USER, 'luca@example.org')
    expect(await pendingChanges(ipad)).toBe(5)
    const report = await syncOnce(ipad, remote)
    expect(report.pushed).toBe(5)
    expect(await pendingChanges(ipad)).toBe(0)
    expect(remote.tables.card_progress.size).toBe(2)
    expect(remote.tables.game_results.size).toBe(2)
    expect(remote.tables.user_stats.get(USER)).toMatchObject({ settings: { newPerDay: 20 } })
    expect(remote.tables.card_progress.get(`${USER}|demo-001`)).toMatchObject({ user_id: USER, box: 1 })
    expect((await getSyncMeta(ipad)).lastSyncAt).not.toBeNull()
  })

  it('merges a second device: rounds of both count, the newer card state wins', async () => {
    // iPad: plays on the 14th, signs in and syncs
    await millionaire(ipad, 16_000, 'demo-001', true, day(14))
    await attachUser(ipad, USER, null)
    await syncOnce(ipad, remote)

    // iPhone: played offline on the 15th before ever signing in
    await millionaire(iphone, 500, 'demo-001', false, day(15))
    await learn(iphone, 'demo-003', true, 300, day(15))
    await attachUser(iphone, USER, null)
    await syncOnce(iphone, remote)
    await syncOnce(ipad, remote)

    for (const db of [ipad, iphone]) {
      expect(await getKonto(db)).toBe(16_800)
      expect(await db.gameResults.count()).toBe(3)
      // answered wrongly on the iPhone later: back in box 1 on both devices
      expect(await db.cardProgress.get('demo-001')).toMatchObject({ box: 1, wrongCount: 1, correctCount: 0 })
      expect(await db.cardProgress.get('demo-003')).toMatchObject({ box: 1 })
    }
  })
})

describe('ongoing sync', () => {
  beforeEach(async () => {
    await attachUser(ipad, USER, null)
    await attachUser(iphone, USER, null)
  })

  it('brings changes from one device to the other', async () => {
    await learn(ipad, 'demo-001', true, 100, day(15))
    await syncOnce(ipad, remote)
    const report = await syncOnce(iphone, remote)
    expect(report.pulled).toBe(2)
    expect(await iphone.cardProgress.get('demo-001')).toMatchObject({ box: 1, dueDate: '2026-12-16' })
    expect(await getKonto(iphone)).toBe(100)

    // the round grows on the iPad; the iPhone gets the newer version of the same result
    await learn(ipad, 'demo-002', true, 400, day(15, 19))
    await syncOnce(ipad, remote)
    await syncOnce(iphone, remote)
    expect(await getKonto(iphone)).toBe(500)
    expect(await iphone.gameResults.count()).toBe(1)
  })

  it('keeps the newer state when an older offline change arrives later', async () => {
    // the iPhone answers offline in the morning, the iPad in the evening
    await learn(iphone, 'demo-001', false, 0, day(15, 9), 'phone-round')
    await learn(ipad, 'demo-001', true, 100, day(15, 20), 'ipad-round')
    await learn(ipad, 'demo-001', true, 100, day(15, 21), 'ipad-round')
    await syncOnce(ipad, remote)
    await syncOnce(iphone, remote)
    await syncOnce(ipad, remote)
    for (const db of [ipad, iphone]) expect(await db.cardProgress.get('demo-001')).toMatchObject({ box: 2 })
    expect(remote.tables.card_progress.get(`${USER}|demo-001`)).toMatchObject({ box: 2 })
  })

  it('only fetches what changed since the last sync', async () => {
    await learn(ipad, 'demo-001', true, 100, day(15))
    await syncOnce(ipad, remote)
    await syncOnce(iphone, remote)
    expect((await syncOnce(iphone, remote)).pulled).toBe(0)
    expect((await getSyncMeta(iphone)).cursors.card_progress).toBeDefined()
  })

  it('keeps a change that happens while uploading for the next sync', async () => {
    await learn(ipad, 'demo-001', true, 100, day(15))
    remote.beforeUpsert = async () => {
      remote.beforeUpsert = null
      await learn(ipad, 'demo-001', true, 100, day(15, 19))
    }
    await syncOnce(ipad, remote)
    expect(await pendingChanges(ipad)).toBeGreaterThan(0)
    await syncOnce(ipad, remote)
    expect(await pendingChanges(ipad)).toBe(0)
    expect(remote.tables.card_progress.get(`${USER}|demo-001`)).toMatchObject({ box: 2 })
  })

  it('keeps everything queued while offline', async () => {
    await learn(ipad, 'demo-001', true, 100, day(15))
    remote.offline = true
    await expect(syncOnce(ipad, remote)).rejects.toThrow()
    expect(await pendingChanges(ipad)).toBe(2)
    remote.offline = false
    await syncOnce(ipad, remote)
    expect(await pendingChanges(ipad)).toBe(0)
  })

  it('pages through large uploads and downloads', async () => {
    const rows = Array.from({ length: PAGE_SIZE + 20 }, (_, i) => `demo-${String(i).padStart(4, '0')}`)
    for (const id of rows) await learn(ipad, id, true, 0, day(15))
    await syncOnce(ipad, remote)
    expect(remote.tables.card_progress.size).toBe(rows.length)
    await syncOnce(iphone, remote)
    expect(await iphone.cardProgress.count()).toBe(rows.length)
  })
})

describe('changing accounts', () => {
  it('removes the state of another account before signing in', async () => {
    await attachUser(ipad, OTHER, null)
    await learn(ipad, 'demo-001', true, 100, day(15))
    await attachUser(ipad, USER, null)
    expect(await ipad.cardProgress.count()).toBe(0)
    expect(await pendingChanges(ipad)).toBe(0)
    expect((await getSyncMeta(ipad)).userId).toBe(USER)
  })

  it('signing in again as the same user keeps the local state', async () => {
    await attachUser(ipad, USER, 'a@example.org')
    await learn(ipad, 'demo-001', true, 100, day(15))
    await attachUser(ipad, USER, 'a@example.org')
    expect(await ipad.cardProgress.count()).toBe(1)
  })

  it('clears the device on sign-out', async () => {
    await attachUser(ipad, USER, null)
    await learn(ipad, 'demo-001', true, 100, day(15))
    await clearLocalState(ipad)
    expect(await getKonto(ipad)).toBe(0)
    expect(await ipad.cardProgress.count()).toBe(0)
    expect((await getSyncMeta(ipad)).userId).toBeNull()
  })

  it('keeps the learning state when a guest account is deleted, and takes it over again on joining', async () => {
    await learn(ipad, 'demo-001', true, 100, day(15))
    await attachUser(ipad, OTHER, null, true)
    expect((await getSyncMeta(ipad)).guest).toBe(true)
    await syncOnce(ipad, remote)
    await learn(ipad, 'demo-002', false, 0, day(15))
    await detachUser(ipad)
    expect(await pendingChanges(ipad)).toBe(0)
    expect((await getSyncMeta(ipad)).userId).toBeNull()
    expect(await ipad.cardProgress.count()).toBe(2)
    expect(await getKonto(ipad)).toBe(100)
    // a new guest account gets everything
    await attachUser(ipad, USER, null, true)
    expect(await pendingChanges(ipad)).toBe(3)
  })
})
