import Dexie, { type EntityTable } from 'dexie'
import type { Settings } from '../lib/settings.ts'

/**
 * Local learning state (IndexedDB). The app works fully offline with it; when signed in, the
 * sync (src/sync) mirrors it to the Supabase tables card_progress, game_results and user_stats.
 */

/**
 * The rounds of the game modes, plus two kinds of rows that are not rounds and are hidden in lists:
 * carryover – balance from before phase 3 that no stored round accounted for;
 * badge – an earned badge (one row per badge, id "badge:<badgeId>", score 0). Stored here because
 * results from several devices are merged row by row, so no badge is ever lost in the sync.
 */
export type GameMode = 'millionaire' | 'learn' | 'exam' | 'survival' | 'weakness' | 'carryover' | 'badge'

export interface GameResult<Details = unknown> {
  /** UUID, so results from several devices never collide */
  id: string
  mode: GameMode
  subjectId: string
  /** euros earned in this round; the account balance is the sum of all scores */
  score: number
  details: Details
  /** ISO timestamp */
  createdAt: string
  /** ISO timestamp of the last change (a Lernmodus round grows answer by answer) */
  updatedAt: string
}

/** Learning state of one question: Leitner box, due date and answer statistics. */
export interface CardProgress {
  questionId: string
  subjectId: string
  /** 0 = new, 1–5 = Leitner box */
  box: number
  /** learning day "YYYY-MM-DD" on which the question is due again; null while new */
  dueDate: string | null
  /**
   * learning day on which the Lernmodus first presented the question as new;
   * counts against the daily limit of new questions
   */
  introducedOn: string | null
  correctCount: number
  wrongCount: number
  /** ISO timestamp */
  lastAnsweredAt: string
  updatedAt: string
}

export interface UserStats {
  /** always LOCAL_USER: the local database holds the state of one person */
  id: string
  /**
   * account balance before phase 3; no longer maintained – the balance is now the sum of all
   * game results (see getKonto)
   */
  konto?: number
  /** only stored values; missing or broken ones fall back to DEFAULT_SETTINGS (see normalizeSettings) */
  settings?: Partial<Settings>
  updatedAt: string
}

export type SyncTable = 'card_progress' | 'game_results' | 'user_stats'

/** A local change that still has to be uploaded. */
export interface OutboxEntry {
  /** `${table}/${rowKey}` */
  key: string
  table: SyncTable
  /** questionId, result id or LOCAL_USER */
  rowKey: string
  /** ISO timestamp of the change; an entry is only removed if it was not changed again meanwhile */
  queuedAt: string
}

export interface SyncMeta {
  key: 'sync'
  /** Supabase user the local state belongs to; null while signed out */
  userId: string | null
  email: string | null
  /** an anonymous account of a friend (phase 6): exists only on this device */
  guest?: boolean
  /** per table: the highest server synced_at seen so far */
  cursors: Partial<Record<SyncTable, string>>
  /** ISO timestamp of the last completed sync */
  lastSyncAt: string | null
}

export const LOCAL_USER = 'local'

export class AppDatabase extends Dexie {
  gameResults!: EntityTable<GameResult, 'id'>
  cardProgress!: EntityTable<CardProgress, 'questionId'>
  userStats!: EntityTable<UserStats, 'id'>
  outbox!: EntityTable<OutboxEntry, 'key'>
  meta!: EntityTable<SyncMeta, 'key'>

  constructor(name = 'wer-wird-ingenieur') {
    super(name)
    this.version(1).stores({
      gameResults: 'id, mode, subjectId, createdAt',
      cardProgress: 'questionId, subjectId',
      userStats: 'id',
    })
    // phase 2: Leitner box and due date; questions answered before count as new
    this.version(2)
      .stores({})
      .upgrade((tx) =>
        tx
          .table('cardProgress')
          .toCollection()
          .modify((row: Partial<CardProgress>) => {
            row.box ??= 0
            row.dueDate ??= null
            row.introducedOn ??= null
          }),
      )
    // phase 3: sync. The balance becomes the sum of all results, so two devices can be merged
    // without losing money; whatever the stored balance had in addition is kept as a carryover.
    this.version(3)
      .stores({ outbox: 'key, table', meta: 'key' })
      .upgrade(async (tx) => {
        const results = tx.table<GameResult>('gameResults')
        await results.toCollection().modify((r: Partial<GameResult>) => {
          r.updatedAt ??= r.createdAt
        })
        const stats = await tx.table<UserStats>('userStats').get(LOCAL_USER)
        const sum = (await results.toArray()).reduce((s, r) => s + r.score, 0)
        const missing = (stats?.konto ?? 0) - sum
        if (missing > 0) {
          const createdAt = new Date(0).toISOString()
          await results.add({
            id: newId(),
            mode: 'carryover',
            subjectId: '',
            score: missing,
            details: {},
            createdAt,
            updatedAt: new Date().toISOString(),
          })
        }
      })
  }
}

export const newId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`

export const db = new AppDatabase()
