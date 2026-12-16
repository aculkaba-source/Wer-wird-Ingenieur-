import {
  LOCAL_USER,
  type AppDatabase,
  type CardProgress,
  type GameResult,
  type OutboxEntry,
  type SyncMeta,
  type SyncTable,
  type UserStats,
} from '../db/db.ts'
import {
  cardFromRemote,
  cardToRemote,
  resultFromRemote,
  resultToRemote,
  statsFromRemote,
  statsToRemote,
  type RemoteRows,
} from './mapping.ts'
import type { RemoteStore } from './remote.ts'

export const SYNC_TABLES: SyncTable[] = ['card_progress', 'game_results', 'user_stats']

/** Rows per request. */
export const PAGE_SIZE = 500
/**
 * Pull a little more than strictly new: a row committed just after another one may carry a
 * slightly older synced_at. Rows fetched twice are harmless, the newest version wins anyway.
 */
export const PULL_OVERLAP_MS = 60_000

const EMPTY_META: SyncMeta = { key: 'sync', userId: null, email: null, cursors: {}, lastSyncAt: null }

export async function getSyncMeta(db: AppDatabase): Promise<SyncMeta> {
  return (await db.meta.get('sync')) ?? EMPTY_META
}

const newer = (a: string, b: string): boolean => Date.parse(a) > Date.parse(b)

/**
 * Connects the local learning state with a signed-in user.
 * - first sign-in on this device: everything stored locally is uploaded to the account;
 * - local state of a different account is removed first (it is stored in that account).
 */
export async function attachUser(db: AppDatabase, userId: string, email: string | null, guest = false): Promise<void> {
  await db.transaction('rw', [db.meta, db.outbox, db.cardProgress, db.gameResults, db.userStats], async () => {
    const meta = await getSyncMeta(db)
    if (meta.userId === userId) {
      if (meta.email !== email || (meta.guest ?? false) !== guest) await db.meta.put({ ...meta, email, guest })
      return
    }
    if (meta.userId !== null) await clearLocalState(db)
    else await queueEverything(db)
    await db.meta.put({ ...EMPTY_META, userId, email, guest })
  })
}

/**
 * Keeps the learning state on this device but forgets the account (after a guest account was
 * deleted on the server). A later sign-in takes the local state over like the first one.
 */
export async function detachUser(db: AppDatabase): Promise<void> {
  await db.transaction('rw', [db.meta, db.outbox], async () => {
    await db.outbox.clear()
    await db.meta.delete('sync')
  })
}

/** Queues every local row for the upload (taking over the state from before the first sign-in). */
async function queueEverything(db: AppDatabase): Promise<void> {
  const at = new Date().toISOString()
  const entries: OutboxEntry[] = []
  const add = (table: SyncTable, rowKey: string) =>
    entries.push({ key: `${table}/${rowKey}`, table, rowKey, queuedAt: at })
  await db.cardProgress.each((r) => add('card_progress', r.questionId))
  await db.gameResults.each((r) => add('game_results', r.id))
  if (await db.userStats.get(LOCAL_USER)) add('user_stats', LOCAL_USER)
  await db.outbox.bulkPut(entries)
}

/** Removes the learning state from this device (on sign-out; it stays in the account). */
export async function clearLocalState(db: AppDatabase): Promise<void> {
  await db.transaction('rw', [db.meta, db.outbox, db.cardProgress, db.gameResults, db.userStats], async () => {
    await Promise.all([
      db.cardProgress.clear(),
      db.gameResults.clear(),
      db.userStats.clear(),
      db.outbox.clear(),
      db.meta.delete('sync'),
    ])
  })
}

export interface SyncReport {
  pushed: number
  pulled: number
}

/** Uploads local changes, then fetches changes from other devices. */
export async function syncOnce(
  db: AppDatabase,
  remote: RemoteStore,
  now: () => Date = () => new Date(),
): Promise<SyncReport> {
  const meta = await getSyncMeta(db)
  if (!meta.userId) throw new Error('syncOnce: no signed-in user')
  const pushed = await push(db, remote, meta.userId)
  const pulled = await pull(db, remote)
  const latest = await getSyncMeta(db)
  if (latest.userId === meta.userId) await db.meta.put({ ...latest, lastSyncAt: now().toISOString() })
  return { pushed, pulled }
}

export async function pendingChanges(db: AppDatabase): Promise<number> {
  return db.outbox.count()
}

async function push(db: AppDatabase, remote: RemoteStore, userId: string): Promise<number> {
  const entries = await db.outbox.toArray()
  let pushed = 0
  for (const table of SYNC_TABLES) {
    const mine = entries.filter((e) => e.table === table)
    for (let i = 0; i < mine.length; i += PAGE_SIZE) {
      const chunk = mine.slice(i, i + PAGE_SIZE)
      const rows = await localRows(
        db,
        table,
        chunk.map((e) => e.rowKey),
        userId,
      )
      await remote.upsert(table, rows)
      pushed += rows.length
      // drop the entries, unless the row was changed again while uploading
      await db.transaction('rw', db.outbox, async () => {
        for (const e of chunk) {
          const current = await db.outbox.get(e.key)
          if (current && current.queuedAt === e.queuedAt) await db.outbox.delete(e.key)
        }
      })
    }
  }
  return pushed
}

async function localRows<T extends SyncTable>(
  db: AppDatabase,
  table: T,
  keys: string[],
  userId: string,
): Promise<RemoteRows[T][]> {
  const present = <R>(rows: (R | undefined)[]) => rows.filter((r): r is R => r !== undefined)
  switch (table) {
    case 'card_progress':
      return present(await db.cardProgress.bulkGet(keys)).map((r) => cardToRemote(r, userId)) as RemoteRows[T][]
    case 'game_results':
      return present(await db.gameResults.bulkGet(keys)).map((r) => resultToRemote(r, userId)) as RemoteRows[T][]
    default:
      return present(await db.userStats.bulkGet(keys)).map((r) => statsToRemote(r, userId)) as RemoteRows[T][]
  }
}

async function pull(db: AppDatabase, remote: RemoteStore): Promise<number> {
  let pulled = 0
  for (const table of SYNC_TABLES) {
    const meta = await getSyncMeta(db)
    const cursor = meta.cursors[table] ?? null
    const since = cursor === null ? null : new Date(Date.parse(cursor) - PULL_OVERLAP_MS).toISOString()
    let highest = cursor
    for (let offset = 0; ; offset += PAGE_SIZE) {
      const rows = await remote.pull(table, since, offset, PAGE_SIZE)
      pulled += await merge(db, table, rows)
      for (const r of rows) if (r.synced_at && (highest === null || newer(r.synced_at, highest))) highest = r.synced_at
      if (rows.length < PAGE_SIZE) break
    }
    if (highest !== cursor) {
      const latest = await getSyncMeta(db)
      await db.meta.put({ ...latest, cursors: { ...latest.cursors, [table]: highest ?? undefined } })
    }
  }
  return pulled
}

/** Stores remote rows that are newer than the local ones; returns how many were taken over. */
async function merge<T extends SyncTable>(db: AppDatabase, table: T, rows: RemoteRows[T][]): Promise<number> {
  if (rows.length === 0) return 0
  let taken = 0
  const takeNewer = async <L extends { updatedAt: string }>(
    local: L | undefined,
    incoming: L,
    put: (row: L) => Promise<unknown>,
  ) => {
    if (local && !newer(incoming.updatedAt, local.updatedAt)) return
    await put(incoming)
    taken++
  }
  await db.transaction('rw', [db.cardProgress, db.gameResults, db.userStats], async () => {
    for (const row of rows) {
      if (table === 'card_progress') {
        const incoming = cardFromRemote(row as RemoteRows['card_progress'])
        await takeNewer<CardProgress>(await db.cardProgress.get(incoming.questionId), incoming, (r) =>
          db.cardProgress.put(r),
        )
      } else if (table === 'game_results') {
        const incoming = resultFromRemote(row as RemoteRows['game_results'])
        await takeNewer<GameResult>(await db.gameResults.get(incoming.id), incoming, (r) => db.gameResults.put(r))
      } else {
        const incoming = statsFromRemote(row as RemoteRows['user_stats'])
        const local = await db.userStats.get(LOCAL_USER)
        // keep fields the server does not know (e.g. the old balance), take the server's settings
        await takeNewer<UserStats>(local, incoming, (r) => db.userStats.put({ ...local, ...r }))
      }
    }
  })
  return taken
}
