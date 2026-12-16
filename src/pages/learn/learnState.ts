import { pointsFor } from '../../lib/learn.ts'
import type { LeitnerState } from '../../lib/leitner.ts'
import { isNumericCorrect } from '../../lib/numbers.ts'
import { defaultRng, shuffle, type Rng } from '../../lib/random.ts'
import type { Question } from '../../lib/schema.ts'

export type LearnKind = 'learn' | 'weakness'

/** Names of a round in the Lernmodus and in the Schwächen-Training. */
export const ROUND_NAMES: Record<LearnKind, string> = { learn: 'Lernrunde', weakness: 'Schwächen-Training' }

/** A question as shown in this session. */
export interface LearnItem {
  question: Question
  /** MC: display position → index in question.answers (shuffled for every display); empty for numeric */
  order: number[]
  /** card box state when the session started */
  start: LeitnerState
}

export type LearnPhase = 'answering' | 'feedback' | 'intermission' | 'finished'
export type LearnRound = 'main' | 'repeat'

export interface LearnLogEntry {
  questionId: string
  round: LearnRound
  /** MC: index in question.answers; numeric: the number entered */
  given: number
  correct: boolean
  /** euros earned (only for correct answers in the main round) */
  points: number
}

export interface LearnState {
  /** the questions of the main round */
  items: LearnItem[]
  /** the questions of the current round */
  queue: LearnItem[]
  round: LearnRound
  index: number
  phase: LearnPhase
  log: LearnLogEntry[]
}

export type LearnAction =
  | { type: 'answer'; given: number }
  | { type: 'next' }
  /** items: the wrongly answered questions, freshly shuffled by the caller */
  | { type: 'startRepeat'; items: LearnItem[] }
  | { type: 'finish' }

export function prepareItems(
  questions: readonly Question[],
  states: ReadonlyMap<string, LeitnerState>,
  rng: Rng = defaultRng,
): LearnItem[] {
  return questions.map((question) => ({
    question,
    order: question.type === 'mc' ? shuffle([0, 1, 2, 3], rng) : [],
    start: states.get(question.id) ?? { box: 0, dueDate: null },
  }))
}

/** The same items with a new answer order, for the repetition at the end. */
export const reshuffle = (items: readonly LearnItem[], rng: Rng = defaultRng): LearnItem[] =>
  items.map((i) => (i.question.type === 'mc' ? { ...i, order: shuffle([0, 1, 2, 3], rng) } : i))

export function initLearn(items: LearnItem[]): LearnState {
  return { items, queue: items, round: 'main', index: 0, phase: items.length > 0 ? 'answering' : 'finished', log: [] }
}

export function isCorrectAnswer(q: Question, given: number): boolean {
  return q.type === 'mc' ? given === q.correct : isNumericCorrect(given, q.solution, q.tolerance)
}

export const currentEntry = (s: LearnState): LearnLogEntry | undefined =>
  s.phase === 'feedback' ? s.log.at(-1) : undefined

export const mainLog = (s: LearnState): LearnLogEntry[] => s.log.filter((l) => l.round === 'main')

/** Main-round items answered wrongly, in the order they were asked. */
export function wrongItems(s: LearnState): LearnItem[] {
  const wrong = new Set(
    mainLog(s)
      .filter((l) => !l.correct)
      .map((l) => l.questionId),
  )
  return s.items.filter((i) => wrong.has(i.question.id))
}

export function learnReducer(s: LearnState, a: LearnAction): LearnState {
  switch (a.type) {
    case 'answer': {
      if (s.phase !== 'answering') return s
      const q = s.queue[s.index].question
      if (!Number.isFinite(a.given)) return s
      const correct = isCorrectAnswer(q, a.given)
      const points = correct && s.round === 'main' ? pointsFor(q) : 0
      return {
        ...s,
        phase: 'feedback',
        log: [...s.log, { questionId: q.id, round: s.round, given: a.given, correct, points }],
      }
    }

    case 'next':
      if (s.phase !== 'feedback') return s
      if (s.index + 1 < s.queue.length) return { ...s, index: s.index + 1, phase: 'answering' }
      if (s.round === 'main' && wrongItems(s).length > 0) return { ...s, phase: 'intermission' }
      return { ...s, phase: 'finished' }

    case 'startRepeat':
      if (s.phase !== 'intermission' || a.items.length === 0) return s
      return { ...s, queue: a.items, round: 'repeat', index: 0, phase: 'answering' }

    case 'finish':
      return s.phase === 'finished' ? s : { ...s, phase: 'finished' }
  }
}
