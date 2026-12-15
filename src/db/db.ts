import Dexie, { type EntityTable } from 'dexie'

/**
 * Local learning state (IndexedDB). Field names follow the planned Supabase tables
 * (card_progress, game_results, user_stats) so the sync in phase 3 can map them 1:1.
 */

export type GameMode = 'millionaire'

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

/** Per-question statistics. Box and due date of the Leitner system follow in phase 2. */
export interface CardProgress {
  questionId: string
  subjectId: string
  correctCount: number
  wrongCount: number
  /** ISO timestamp */
  lastAnsweredAt: string
  updatedAt: string
}

export interface UserStats {
  /** always LOCAL_USER until login exists */
  id: string
  /** account balance in euros */
  konto: number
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
  }
}

export const db = new AppDatabase()
