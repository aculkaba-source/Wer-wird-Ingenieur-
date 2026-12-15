import { applyAnswer, learningDay, NEW_CARD, type AnswerOutcome, type LeitnerState } from '../lib/leitner.ts'
import {
  DEFAULT_SETTINGS,
  LOCAL_USER,
  db as defaultDb,
  newId,
  type AppDatabase,
  type CardProgress,
  type GameMode,
  type GameResult,
  type Settings,
  type SyncTable,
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

export const outcomeOf = (a: Pick<AnswerRecord, 'correct' | 'withJoker'>): AnswerOutcome =>
  !a.correct ? 'wrong' : a.withJoker ? 'correctWithJoker' : 'correct'

export const leitnerState = (row: Pick<CardProgress, 'box' | 'dueDate'> | undefined): LeitnerState =>
  row ? { box: row.box ?? 0, dueDate: row.dueDate ?? null } : NEW_CARD

/** Remembers that a row has to be uploaded (must run inside a transaction that includes db.outbox). */
export async function queueSync(db: AppDatabase, table: SyncTable, rowKey: string, at: string): Promise<void> {
  await db.outbox.put({ key: `${table}/${rowKey}`, table, rowKey, queuedAt: at })
}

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
  await queueSync(db, 'card_progress', answer.questionId, iso)
  return { questionId: answer.questionId, before, after }
}

/**
 * Stores a finished round in one transaction: the result and the card box and statistics of
 * every answered question. Returns the new balance.
 */
export async function saveGame<Details>(
  input: SaveGameInput<Details>,
  db: AppDatabase = defaultDb,
  now: Date = new Date(),
): Promise<SaveGameResult> {
  return db.transaction('rw', [db.gameResults, db.cardProgress, db.outbox], async () => {
    const iso = now.toISOString()
    const result: GameResult<Details> = {
      id: newId(),
      mode: input.mode,
      subjectId: input.subjectId,
      score: input.score,
      details: input.details,
      createdAt: iso,
      updatedAt: iso,
    }
    await db.gameResults.add(result)
    await queueSync(db, 'game_results', result.id, iso)
    const changes: LeitnerChange[] = []
    for (const a of input.answers) changes.push(await updateCard(db, a, now))
    return { konto: await getKonto(db), changes }
  })
}

/** Summary of a Lernmodus round, stored with its result (game_results.details). */
export interface LearnDetails {
  /** selected chapters, empty = all */
  chapters: string[]
  /** questions planned for the round */
  planned: number
  answered: number
  correct: number
  repeated: number
  repeatedCorrect: number
}

export interface LearnAnswerInput extends AnswerRecord {
  /** the round this answer belongs to (id of its result) */
  roundId: string
  chapters: string[]
  planned: number
  /** euros credited to the account for this answer */
  points: number
  /** the question was new when the Lernmodus showed it (daily limit) */
  introduced: boolean
}

/**
 * Stores a single answer of the Lernmodus right away, so nothing is lost if the app is closed:
 * the card box of the question and the result of the round, which grows answer by answer.
 */
export async function recordAnswer(
  input: LearnAnswerInput,
  db: AppDatabase = defaultDb,
  now: Date = new Date(),
): Promise<{ konto: number; change: LeitnerChange }> {
  return db.transaction('rw', [db.gameResults, db.cardProgress, db.outbox], async () => {
    const change = await updateCard(db, input, now, input.introduced)
    const iso = now.toISOString()
    const existing = (await db.gameResults.get(input.roundId)) as GameResult<LearnDetails> | undefined
    const details: LearnDetails = existing?.details ?? {
      chapters: input.chapters,
      planned: input.planned,
      answered: 0,
      correct: 0,
      repeated: 0,
      repeatedCorrect: 0,
    }
    await db.gameResults.put({
      id: input.roundId,
      mode: 'learn',
      subjectId: input.subjectId,
      score: (existing?.score ?? 0) + input.points,
      details: { ...details, answered: details.answered + 1, correct: details.correct + (input.correct ? 1 : 0) },
      createdAt: existing?.createdAt ?? iso,
      updatedAt: iso,
    })
    await queueSync(db, 'game_results', input.roundId, iso)
    return { konto: await getKonto(db), change }
  })
}

/** Adds the outcome of the repetition at the end of a Lernmodus round to its result. */
export async function finishLearnRound(
  roundId: string,
  repeated: number,
  repeatedCorrect: number,
  db: AppDatabase = defaultDb,
  now: Date = new Date(),
): Promise<void> {
  await db.transaction('rw', [db.gameResults, db.outbox], async () => {
    const existing = (await db.gameResults.get(roundId)) as GameResult<LearnDetails> | undefined
    if (!existing) return
    const iso = now.toISOString()
    await db.gameResults.put({
      ...existing,
      details: { ...existing.details, repeated, repeatedCorrect },
      updatedAt: iso,
    })
    await queueSync(db, 'game_results', roundId, iso)
  })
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

/** The account balance: everything earned in all rounds on all synced devices. */
export async function getKonto(db: AppDatabase = defaultDb): Promise<number> {
  let sum = 0
  await db.gameResults.each((r) => {
    sum += r.score
  })
  return sum
}

/** When each question of a subject was last answered (ms since epoch). */
export async function getLastAnswered(subjectId: string, db: AppDatabase = defaultDb): Promise<Map<string, number>> {
  const rows = await db.cardProgress.where('subjectId').equals(subjectId).toArray()
  return new Map(rows.map((r) => [r.questionId, Date.parse(r.lastAnsweredAt)]))
}

const isRound = (r: GameResult) => r.mode !== 'carryover'

export async function getRecentResults(limit = 5, db: AppDatabase = defaultDb): Promise<GameResult[]> {
  return db.gameResults.orderBy('createdAt').reverse().filter(isRound).limit(limit).toArray()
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
  return db.gameResults.filter(isRound).count()
}
