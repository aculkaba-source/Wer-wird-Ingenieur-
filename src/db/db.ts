import Dexie, { type EntityTable } from 'dexie'

/**
 * Local learning state (IndexedDB). Field names follow the planned Supabase tables
 * (card_progress, game_results, user_stats) so the sync in phase 3 can map them 1:1.
 */

export type GameMode = 'millionaire' | 'learn'

export interface GameResult<Details = unknown> {
  /** UUID, so results from several devices never collide when synced later */
  id: string
  mode: GameMode
  subjectId: string
  /** euros won in this round */
  score: number
  details: Details
  /** ISO timestamp */
  createdAt: string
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

export interface Settings {
  /** new questions per subject and day in the Lernmodus */
  newPerDay: number
}

export const DEFAULT_SETTINGS: Settings = { newPerDay: 15 }

export interface UserStats {
  /** always LOCAL_USER until login exists */
  id: string
  /** account balance in euros */
  konto: number
  /** only stored values; missing ones fall back to DEFAULT_SETTINGS (settings page: phase 4) */
  settings?: Partial<Settings>
  updatedAt: string
}

export const LOCAL_USER = 'local'

export class AppDatabase extends Dexie {
  gameResults!: EntityTable<GameResult, 'id'>
  cardProgress!: EntityTable<CardProgress, 'questionId'>
  userStats!: EntityTable<UserStats, 'id'>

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
  }
}

export const db = new AppDatabase()
