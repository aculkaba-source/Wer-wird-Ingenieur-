import { LOCAL_USER, type CardProgress, type GameResult, type SyncTable, type UserStats } from '../db/db.ts'

/** Rows as stored in the Supabase tables (see supabase/migrations). */
export interface RemoteCardProgress {
  user_id: string
  question_id: string
  subject_id: string
  box: number
  due_date: string | null
  introduced_on: string | null
  correct_count: number
  wrong_count: number
  last_answered_at: string | null
  updated_at: string
  /** set by the server; absent when uploading */
  synced_at?: string
}

export interface RemoteGameResult {
  user_id: string
  id: string
  mode: string
  subject_id: string
  score: number
  details: unknown
  created_at: string
  updated_at: string
  synced_at?: string
}

/** Only the columns the app uses so far; streak, highscores and badges follow in phase 4. */
export interface RemoteUserStats {
  user_id: string
  settings: Record<string, unknown>
  updated_at: string
  synced_at?: string
}

export interface RemoteRows {
  card_progress: RemoteCardProgress
  game_results: RemoteGameResult
  user_stats: RemoteUserStats
}

export type RemoteRow = RemoteRows[SyncTable]

/** Columns identifying a row, for "insert … on conflict". */
export const CONFLICT_COLUMNS: Record<SyncTable, string> = {
  card_progress: 'user_id,question_id',
  game_results: 'user_id,id',
  user_stats: 'user_id',
}

/** Postgres returns "2026-12-15T10:00:00+00:00"; locally timestamps are ISO strings in UTC. */
const iso = (timestamp: string): string => new Date(timestamp).toISOString()

export const cardToRemote = (row: CardProgress, userId: string): RemoteCardProgress => ({
  user_id: userId,
  question_id: row.questionId,
  subject_id: row.subjectId,
  box: row.box,
  due_date: row.dueDate,
  introduced_on: row.introducedOn,
  correct_count: row.correctCount,
  wrong_count: row.wrongCount,
  last_answered_at: row.lastAnsweredAt || null,
  updated_at: row.updatedAt,
})

export const cardFromRemote = (row: RemoteCardProgress): CardProgress => ({
  questionId: row.question_id,
  subjectId: row.subject_id,
  box: row.box,
  dueDate: row.due_date,
  introducedOn: row.introduced_on,
  correctCount: row.correct_count,
  wrongCount: row.wrong_count,
  lastAnsweredAt: row.last_answered_at ? iso(row.last_answered_at) : '',
  updatedAt: iso(row.updated_at),
})

export const resultToRemote = (row: GameResult, userId: string): RemoteGameResult => ({
  user_id: userId,
  id: row.id,
  mode: row.mode,
  subject_id: row.subjectId,
  score: row.score,
  details: row.details ?? {},
  created_at: row.createdAt,
  updated_at: row.updatedAt,
})

export const resultFromRemote = (row: RemoteGameResult): GameResult => ({
  id: row.id,
  mode: row.mode as GameResult['mode'],
  subjectId: row.subject_id,
  // bigint columns may come back as strings
  score: Number(row.score),
  details: row.details,
  createdAt: iso(row.created_at),
  updatedAt: iso(row.updated_at),
})

export const statsToRemote = (row: UserStats, userId: string): RemoteUserStats => ({
  user_id: userId,
  settings: row.settings ?? {},
  updated_at: row.updatedAt,
})

export const statsFromRemote = (row: RemoteUserStats): UserStats => ({
  id: LOCAL_USER,
  settings: row.settings ?? {},
  updatedAt: iso(row.updated_at),
})
