import { LOCAL_USER, db as defaultDb, type AppDatabase, type GameMode, type GameResult } from './db.ts'

export interface AnswerRecord {
  questionId: string
  subjectId: string
  correct: boolean
}

export interface SaveGameInput<Details> {
  mode: GameMode
  subjectId: string
  score: number
  details: Details
  answers: AnswerRecord[]
}

const newId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`

/**
 * Stores a finished round in one transaction: the result, the answer statistics of every
 * question and the new account balance. Returns the new balance.
 */
export async function saveGame<Details>(input: SaveGameInput<Details>, db: AppDatabase = defaultDb): Promise<number> {
  const now = new Date().toISOString()
  return db.transaction('rw', db.gameResults, db.cardProgress, db.userStats, async () => {
    const result: GameResult<Details> = {
      id: newId(),
      mode: input.mode,
      subjectId: input.subjectId,
      score: input.score,
      details: input.details,
      createdAt: now,
    }
    await db.gameResults.add(result)

    for (const a of input.answers) {
      const existing = await db.cardProgress.get(a.questionId)
      await db.cardProgress.put({
        questionId: a.questionId,
        subjectId: a.subjectId,
        correctCount: (existing?.correctCount ?? 0) + (a.correct ? 1 : 0),
        wrongCount: (existing?.wrongCount ?? 0) + (a.correct ? 0 : 1),
        lastAnsweredAt: now,
        updatedAt: now,
      })
    }

    const stats = await db.userStats.get(LOCAL_USER)
    const konto = (stats?.konto ?? 0) + input.score
    await db.userStats.put({ id: LOCAL_USER, konto, updatedAt: now })
    return konto
  })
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
