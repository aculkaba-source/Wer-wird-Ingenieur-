import { examDurationMs, scoreExam, type ExamScore } from '../../lib/exam.ts'
import { pointsFor } from '../../lib/learn.ts'
import { parseNumberInput } from '../../lib/numbers.ts'
import { defaultRng, shuffle, type Rng } from '../../lib/random.ts'
import type { Question } from '../../lib/schema.ts'
import { isCorrectAnswer } from '../learn/learnState.ts'

export interface ExamItem {
  question: Question
  /** MC: display position → index in question.answers; empty for numeric */
  order: number[]
}

export interface ExamState {
  subjectId: string
  chapters: string[]
  items: ExamItem[]
  /** per question: MC answer index or the entered number; null = not answered */
  given: (number | null)[]
  /** per question: the text typed into the number field */
  inputs: string[]
  index: number
  minutesPerQuestion: number
  /** ms since epoch */
  startedAt: number
  deadline: number
  /** set when the exam was handed in or the time ran out */
  finished: { at: number; timedOut: boolean } | null
}

export type ExamAction =
  | { type: 'select'; answer: number }
  | { type: 'input'; text: string }
  | { type: 'go'; index: number }
  | { type: 'finish'; at: number; timedOut: boolean }

export function startExam(
  subjectId: string,
  chapters: string[],
  questions: readonly Question[],
  minutesPerQuestion: number,
  now: number,
  rng: Rng = defaultRng,
): ExamState {
  return {
    subjectId,
    chapters,
    items: questions.map((question) => ({
      question,
      order: question.type === 'mc' ? shuffle([0, 1, 2, 3], rng) : [],
    })),
    given: questions.map(() => null),
    inputs: questions.map(() => ''),
    index: 0,
    minutesPerQuestion,
    startedAt: now,
    deadline: now + examDurationMs(questions.length, minutesPerQuestion),
    finished: null,
  }
}

const replaceAt = <T>(list: readonly T[], index: number, value: T): T[] => list.map((v, i) => (i === index ? value : v))

export function examReducer(s: ExamState, a: ExamAction): ExamState {
  if (s.finished) return s
  const item = s.items[s.index]
  switch (a.type) {
    case 'select':
      if (item.question.type !== 'mc') return s
      // tapping the selected answer again takes it back
      return { ...s, given: replaceAt(s.given, s.index, s.given[s.index] === a.answer ? null : a.answer) }
    case 'input':
      if (item.question.type !== 'numeric') return s
      return {
        ...s,
        inputs: replaceAt(s.inputs, s.index, a.text),
        given: replaceAt(s.given, s.index, parseNumberInput(a.text)),
      }
    case 'go':
      return a.index >= 0 && a.index < s.items.length ? { ...s, index: a.index } : s
    case 'finish':
      return { ...s, finished: { at: Math.min(a.at, s.deadline), timedOut: a.timedOut } }
  }
}

export const answeredCount = (s: ExamState): number => s.given.filter((g) => g !== null).length

export interface ExamResultEntry {
  questionId: string
  given: number | null
  correct: boolean
}

/** Stored with the result (game_results.details). */
export interface ExamDetails {
  chapters: string[]
  count: number
  minutesPerQuestion: number
  answered: number
  correct: number
  percent: number
  grade: number
  timedOut: boolean
  durationMs: number
  answers: ExamResultEntry[]
}

export interface ExamOutcome {
  score: ExamScore
  entries: ExamResultEntry[]
  /** euros: difficulty × 100 per correct answer */
  points: number
  durationMs: number
}

export function evaluateExam(s: ExamState, gradeScale?: readonly number[]): ExamOutcome {
  const entries = s.items.map((item, i): ExamResultEntry => {
    const given = s.given[i]
    return { questionId: item.question.id, given, correct: given !== null && isCorrectAnswer(item.question, given) }
  })
  return {
    score: scoreExam(
      entries.map((e) => ({ answered: e.given !== null, correct: e.correct })),
      gradeScale,
    ),
    entries,
    points: s.items.reduce((sum, item, i) => sum + (entries[i].correct ? pointsFor(item.question) : 0), 0),
    durationMs: Math.max(0, (s.finished?.at ?? s.deadline) - s.startedAt),
  }
}

// ---------------------------------------------------------------------------------------------
// An exam in progress survives closing the app: it is kept in localStorage until it is finished.
// ---------------------------------------------------------------------------------------------

interface StoredExam {
  v: 1
  subjectId: string
  chapters: string[]
  ids: string[]
  orders: number[][]
  given: (number | null)[]
  inputs: string[]
  index: number
  minutesPerQuestion: number
  startedAt: number
  deadline: number
}

export const storageKey = (subjectId: string): string => `wer-wird-ingenieur:exam:${subjectId}`

export function serializeExam(s: ExamState): string {
  const stored: StoredExam = {
    v: 1,
    subjectId: s.subjectId,
    chapters: s.chapters,
    ids: s.items.map((i) => i.question.id),
    orders: s.items.map((i) => i.order),
    given: s.given,
    inputs: s.inputs,
    index: s.index,
    minutesPerQuestion: s.minutesPerQuestion,
    startedAt: s.startedAt,
    deadline: s.deadline,
  }
  return JSON.stringify(stored)
}

/** The stored exam, or null if there is none or its questions no longer exist. */
export function restoreExam(json: string | null, questions: readonly Question[]): ExamState | null {
  if (!json) return null
  try {
    const s = JSON.parse(json) as StoredExam
    if (s.v !== 1 || !Array.isArray(s.ids) || s.ids.length === 0) return null
    const byId = new Map(questions.map((q) => [q.id, q]))
    const items = s.ids.map((id, i) => {
      const question = byId.get(id)
      const order = s.orders[i]
      if (!question) throw new Error('question removed')
      return { question, order: question.type === 'mc' && order?.length === 4 ? order : [] }
    })
    if (items.some((i) => i.question.type === 'mc' && i.order.length !== 4)) return null
    return {
      subjectId: s.subjectId,
      chapters: s.chapters ?? [],
      items,
      given: items.map((_, i) => (typeof s.given[i] === 'number' ? s.given[i] : null)),
      inputs: items.map((_, i) => (typeof s.inputs[i] === 'string' ? s.inputs[i] : '')),
      index: Math.min(Math.max(0, s.index | 0), items.length - 1),
      minutesPerQuestion: s.minutesPerQuestion,
      startedAt: s.startedAt,
      deadline: s.deadline,
      finished: null,
    }
  } catch {
    return null
  }
}
