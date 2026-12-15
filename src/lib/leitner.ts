/**
 * Leitner system (CLAUDE.md, section 6).
 *
 * Box 0 means "new" (not in any box yet), boxes 1–5 are the compartments of the card box.
 * Dates are learning days in the form "YYYY-MM-DD". A learning day ends at 4:00 local time,
 * so a session after midnight still counts for the previous day.
 */

/** Days until the next repetition, index = box − 1. */
export const BOX_INTERVALS = [1, 2, 4, 8, 15] as const
export const NEW_BOX = 0
export const MAX_BOX = 5
/** Local hour at which a new learning day begins. */
export const DAY_START_HOUR = 4

export interface LeitnerState {
  /** 0 = new, 1–5 = box */
  box: number
  /** learning day on which the question is due again; null while new */
  dueDate: string | null
}

/** correct = without joker; a joker keeps box and due date as they are */
export type AnswerOutcome = 'correct' | 'correctWithJoker' | 'wrong'

export const NEW_CARD: LeitnerState = { box: NEW_BOX, dueDate: null }

const pad = (n: number) => String(n).padStart(2, '0')

/** The learning day a moment belongs to (local time, day changes at 4:00). */
export function learningDay(date: Date = new Date()): string {
  // work with the local calendar date, not with "now − 4 h": that would be off by an hour on DST nights
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  if (date.getHours() < DAY_START_HOUR) day.setDate(day.getDate() - 1)
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`
}

function parseDay(day: string): number {
  const [y, m, d] = day.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}

const formatUtcDay = (ms: number): string => {
  const d = new Date(ms)
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
}

export function addDays(day: string, days: number): string {
  return formatUtcDay(parseDay(day) + days * 86_400_000)
}

/** Whole days from `from` to `to` (negative if `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return Math.round((parseDay(to) - parseDay(from)) / 86_400_000)
}

export function intervalForBox(box: number): number {
  return BOX_INTERVALS[Math.min(Math.max(box, 1), MAX_BOX) - 1]
}

/** The new box and due date after an answer given on learning day `today`. */
export function applyAnswer(state: LeitnerState, outcome: AnswerOutcome, today: string): LeitnerState {
  if (outcome === 'correctWithJoker') return state
  if (outcome === 'wrong') return { box: 1, dueDate: addDays(today, intervalForBox(1)) }
  const box = Math.min(state.box + 1, MAX_BOX)
  return { box, dueDate: addDays(today, intervalForBox(box)) }
}

export const isNew = (s: LeitnerState): boolean => s.box === NEW_BOX
export const isMastered = (s: LeitnerState): boolean => s.box === MAX_BOX
export const isDue = (s: LeitnerState, today: string): boolean =>
  s.box !== NEW_BOX && s.dueDate !== null && s.dueDate <= today

export interface ProgressSummary {
  total: number
  mastered: number
  due: number
  /** questions that are not in any box yet */
  fresh: number
  /** number of questions per box, index 0 = new, 1–5 = box */
  boxes: number[]
  /** weighted progress 0…1: new = 0, box 1 = 1 … box 5 = 5, divided by 5 · total */
  weighted: number
  /** earliest due date after today, null if nothing is scheduled */
  nextDue: string | null
}

/**
 * Progress of a set of questions. Only the given questions count: progress rows of questions
 * that no longer exist in the question file are ignored.
 */
export function summarizeProgress(
  questionIds: readonly string[],
  states: ReadonlyMap<string, LeitnerState>,
  today: string,
): ProgressSummary {
  const boxes = [0, 0, 0, 0, 0, 0]
  let due = 0
  let nextDue: string | null = null
  for (const id of questionIds) {
    const s = states.get(id) ?? NEW_CARD
    boxes[Math.min(Math.max(s.box, 0), MAX_BOX)]++
    if (isDue(s, today)) due++
    else if (s.dueDate !== null && s.box !== NEW_BOX && (nextDue === null || s.dueDate < nextDue)) nextDue = s.dueDate
  }
  const total = questionIds.length
  const points = boxes.reduce((sum, n, box) => sum + n * box, 0)
  return {
    total,
    mastered: boxes[MAX_BOX],
    due,
    fresh: boxes[NEW_BOX],
    boxes,
    weighted: total === 0 ? 0 : points / (MAX_BOX * total),
    nextDue,
  }
}

/** "heute", "morgen", "übermorgen", "in 5 Tagen" or a date for days further away. */
export function describeDue(day: string, today: string): string {
  const diff = daysBetween(today, day)
  if (diff <= 0) return 'heute'
  if (diff === 1) return 'morgen'
  if (diff === 2) return 'übermorgen'
  if (diff <= 14) return `in ${diff} Tagen`
  const [y, m, d] = day.split('-')
  return `am ${Number(d)}.${Number(m)}.${y}`
}

/** "Fach 3" or "Neu" */
export const boxLabel = (box: number): string => (box === NEW_BOX ? 'Neu' : `Fach ${box}`)
