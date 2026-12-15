import { applyAnswer, learningDay, NEW_CARD, type AnswerOutcome, type LeitnerState } from '../lib/leitner.ts'
import {
  DEFAULT_SETTINGS,
  LOCAL_USER,
  db as defaultDb,
  type AppDatabase,
  type CardProgress,
  type GameMode,
  type GameResult,
  type Settings,
} from './db.ts'

export interface AnswerRecord {
  questionId: string
  subjectId: string
  correct: boolean
  /** a joker was used on this question: a correct answer then keeps box and due date */
  withJoker?: boolean
}

/** How an answer moved a question in the card box. */
export interface LeitnerChange {
  questionId: string
  before: LeitnerState
  after: LeitnerState
}

export interface SaveGameInput<Details> {
  mode: GameMode
  subjectId: string
  score: number
  details: Details
  answers: AnswerRecord[]
}

export interface SaveGameResult {
  /** new account balance */
  konto: number
  changes: LeitnerChange[]
}

const newId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`

export const outcomeOf = (a: Pick<AnswerRecord, 'correct' | 'withJoker'>): AnswerOutcome =>
  !a.correct ? 'wrong' : a.withJoker ? 'correctWithJoker' : 'correct'

export const leitnerState = (row: Pick<CardProgress, 'box' | 'dueDate'> | undefined): LeitnerState =>
  row ? { box: row.box ?? 0, dueDate: row.dueDate ?? null } : NEW_CARD

/** Applies one answer to the card box and the statistics of its question (inside a transaction). */
async function updateCard(
  db: AppDatabase,
  answer: AnswerRecord,
  now: Date,
  introduced = false,
): Promise<LeitnerChange> {
  const today = learningDay(now)
  const iso = now.toISOString()
  const existing = await db.cardProgress.get(answer.questionId)
  const before = leitnerState(existing)
  const after = applyAnswer(before, outcomeOf(answer), today)
  await db.cardProgress.put({
    questionId: answer.questionId,
    subjectId: answer.subjectId,
    box: after.box,
    dueDate: after.dueDate,
    introducedOn: existing?.introducedOn ?? (introduced ? today : null),
    correctCount: (existing?.correctCount ?? 0) + (answer.correct ? 1 : 0),
    wrongCount: (existing?.wrongCount ?? 0) + (answer.correct ? 0 : 1),
    lastAnsweredAt: iso,
    updatedAt: iso,
  })
  return { questionId: answer.questionId, before, after }
}

async function addToKonto(db: AppDatabase, amount: number, now: Date): Promise<number> {
  const stats = await db.userStats.get(LOCAL_USER)
  const konto = (stats?.konto ?? 0) + amount
  await db.userStats.put({ ...stats, id: LOCAL_USER, konto, updatedAt: now.toISOString() })
  return konto
}

/**
 * Stores a finished round in one transaction: the result, the card box and statistics of every
 * answered question and the new account balance.
 */
export async function saveGame<Details>(
  input: SaveGameInput<Details>,
  db: AppDatabase = defaultDb,
  now: Date = new Date(),
): Promise<SaveGameResult> {
  return db.transaction('rw', db.gameResults, db.cardProgress, db.userStats, async () => {
    await db.gameResults.add(resultRow(input, now))
    const changes: LeitnerChange[] = []
    for (const a of input.answers) changes.push(await updateCard(db, a, now))
    const konto = await addToKonto(db, input.score, now)
    return { konto, changes }
  })
}

export interface LearnAnswerInput extends AnswerRecord {
  /** euros credited to the account for this answer */
  points: number
  /** the question was new when the Lernmodus showed it (daily limit) */
  introduced: boolean
}

/** Stores a single answer of the Lernmodus right away, so nothing is lost if the app is closed. */
export async function recordAnswer(
  input: LearnAnswerInput,
  db: AppDatabase = defaultDb,
  now: Date = new Date(),
): Promise<{ konto: number; change: LeitnerChange }> {
  return db.transaction('rw', db.cardProgress, db.userStats, async () => {
    const change = await updateCard(db, input, now, input.introduced)
    const konto = input.points !== 0 ? await addToKonto(db, input.points, now) : await getKonto(db)
    return { konto, change }
  })
}

/** Stores the result of a round whose points were already credited answer by answer. */
export async function saveResult<Details>(
  input: Omit<SaveGameInput<Details>, 'answers'>,
  db: AppDatabase = defaultDb,
  now: Date = new Date(),
): Promise<void> {
  await db.gameResults.add(resultRow(input, now))
}

function resultRow<Details>(input: Omit<SaveGameInput<Details>, 'answers'>, now: Date): GameResult<Details> {
  return {
    id: newId(),
    mode: input.mode,
    subjectId: input.subjectId,
    score: input.score,
    details: input.details,
    createdAt: now.toISOString(),
  }
}

/** Card box state of all answered questions of a subject (all subjects if omitted). */
export async function getProgress(subjectId?: string, db: AppDatabase = defaultDb): Promise<CardProgress[]> {
  return subjectId === undefined
    ? db.cardProgress.toArray()
    : db.cardProgress.where('subjectId').equals(subjectId).toArray()
}

/** How many questions of a subject the Lernmodus has introduced as new on a learning day. */
export async function countIntroduced(subjectId: string, day: string, db: AppDatabase = defaultDb): Promise<number> {
  return db.cardProgress
    .where('subjectId')
    .equals(subjectId)
    .filter((r) => r.introducedOn === day)
    .count()
}

export async function getSettings(db: AppDatabase = defaultDb): Promise<Settings> {
  const stored = (await db.userStats.get(LOCAL_USER))?.settings
  return { ...DEFAULT_SETTINGS, ...stored }
}

export async function getKonto(db: AppDatabase = defaultDb): Promise<number> {
  return (await db.userStats.get(LOCAL_USER))?.konto ?? 0
}

/** When each question of a subject was last answered (ms since epoch). */
export async function getLastAnswered(subjectId: string, db: AppDatabase = defaultDb): Promise<Map<string, number>> {
  const rows = await db.cardProgress.where('subjectId').equals(subjectId).toArray()
  return new Map(rows.map((r) => [r.questionId, Date.parse(r.lastAnsweredAt)]))
}

export async function getRecentResults(limit = 5, db: AppDatabase = defaultDb): Promise<GameResult[]> {
  return db.gameResults.orderBy('createdAt').reverse().limit(limit).toArray()
}

export async function getBestScore(
  subjectId: string,
  mode: GameMode,
  db: AppDatabase = defaultDb,
): Promise<number | null> {
  const rows = await db.gameResults
    .where('subjectId')
    .equals(subjectId)
    .filter((r) => r.mode === mode)
    .toArray()
  return rows.length === 0 ? null : Math.max(...rows.map((r) => r.score))
}

export async function countResults(db: AppDatabase = defaultDb): Promise<number> {
  return db.gameResults.count()
}
