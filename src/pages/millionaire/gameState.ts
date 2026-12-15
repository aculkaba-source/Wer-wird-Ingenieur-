import { pluralize } from '../../lib/format.ts'
import type { EstimateRange, JokerKind } from '../../lib/jokers.ts'
import { prizeForStage, prizeOnQuit, prizeOnWrong } from '../../lib/millionaire.ts'
import { isNumericCorrect } from '../../lib/numbers.ts'
import { defaultRng, shuffle, type Rng } from '../../lib/random.ts'
import type { Question } from '../../lib/schema.ts'

/** Labels of the answer positions on screen. */
export const LETTERS = ['A', 'B', 'C', 'D'] as const

/** A question as played in this round. */
export interface PlayedQuestion {
  question: Question
  /** MC: display position → index in question.answers (shuffled per game); empty for numeric */
  order: number[]
}

export type Phase = 'answering' | 'locked' | 'revealed' | 'finished'
export type Outcome = 'won' | 'quit' | 'wrong'
export type AudienceResult = { kind: 'mc'; votes: number[] } | { kind: 'numeric'; range: EstimateRange }

export interface AnswerLog {
  questionId: string
  /** 1-based stage */
  stage: number
  /** MC: index in question.answers; numeric: the number entered */
  given: number
  correct: boolean
  jokers: JokerKind[]
}

export interface GameState {
  items: PlayedQuestion[]
  /** index of the current question = number of correct answers so far */
  index: number
  phase: Phase
  /** MC: selected index in question.answers */
  selection: number | null
  /** numeric: the value that was logged in */
  numericValue: number | null
  available: Record<JokerKind, boolean>
  /** MC answer indices removed by 50:50 on the current question */
  removed: number[]
  audience: AudienceResult | null
  phoneHint: boolean
  jokersThisQuestion: JokerKind[]
  log: AnswerLog[]
  outcome: Outcome | null
  /** final winnings once the outcome is known */
  prize: number
}

/** Freezes the answer order of every MC question for this game. */
export function prepareGame(questions: readonly Question[], rng: Rng = defaultRng): PlayedQuestion[] {
  return questions.map((question) => ({
    question,
    order: question.type === 'mc' ? shuffle([0, 1, 2, 3], rng) : [],
  }))
}

export function initGame(items: PlayedQuestion[]): GameState {
  return {
    items,
    index: 0,
    phase: 'answering',
    selection: null,
    numericValue: null,
    available: { fiftyFifty: true, audience: true, phone: true },
    removed: [],
    audience: null,
    phoneHint: false,
    jokersThisQuestion: [],
    log: [],
    outcome: null,
    prize: 0,
  }
}

export type GameAction =
  | { type: 'select'; answer: number }
  | { type: 'lock'; numericValue?: number }
  | { type: 'reveal' }
  | { type: 'next' }
  | { type: 'finish' }
  | { type: 'quit' }
  | { type: 'fiftyFifty'; removed: number[] }
  | { type: 'audience'; result: AudienceResult }
  | { type: 'phone' }

export const currentPrize = (s: GameState): number => prizeOnQuit(s.index)
export const isLastQuestion = (s: GameState): boolean => s.index === s.items.length - 1

/** Pure reducer; random results (50:50, audience) are computed by the caller and passed in. */
export function gameReducer(s: GameState, a: GameAction): GameState {
  const item = s.items[s.index]
  switch (a.type) {
    case 'select':
      if (s.phase !== 'answering' || item.question.type !== 'mc' || s.removed.includes(a.answer)) return s
      return { ...s, selection: a.answer }

    case 'lock':
      if (s.phase !== 'answering') return s
      if (item.question.type === 'mc') return s.selection === null ? s : { ...s, phase: 'locked' }
      if (a.numericValue === undefined || !Number.isFinite(a.numericValue)) return s
      return { ...s, phase: 'locked', numericValue: a.numericValue }

    case 'reveal': {
      if (s.phase !== 'locked') return s
      const q = item.question
      const given = q.type === 'mc' ? (s.selection as number) : (s.numericValue as number)
      const correct = q.type === 'mc' ? given === q.correct : isNumericCorrect(given, q.solution, q.tolerance)
      const log = [...s.log, { questionId: q.id, stage: s.index + 1, given, correct, jokers: s.jokersThisQuestion }]
      if (!correct) return { ...s, phase: 'revealed', log, outcome: 'wrong', prize: prizeOnWrong(s.index) }
      if (isLastQuestion(s))
        return { ...s, phase: 'revealed', log, outcome: 'won', prize: prizeForStage(s.items.length) }
      return { ...s, phase: 'revealed', log }
    }

    case 'next':
      if (s.phase !== 'revealed' || s.outcome !== null) return s
      return {
        ...s,
        index: s.index + 1,
        phase: 'answering',
        selection: null,
        numericValue: null,
        removed: [],
        audience: null,
        phoneHint: false,
        jokersThisQuestion: [],
      }

    case 'finish':
      if (s.phase !== 'revealed' || s.outcome === null) return s
      return { ...s, phase: 'finished' }

    case 'quit':
      if (s.phase !== 'answering') return s
      return { ...s, phase: 'finished', outcome: 'quit', prize: currentPrize(s) }

    case 'fiftyFifty':
      if (s.phase !== 'answering' || !s.available.fiftyFifty || item.question.type !== 'mc') return s
      return {
        ...s,
        available: { ...s.available, fiftyFifty: false },
        removed: a.removed,
        selection: s.selection !== null && a.removed.includes(s.selection) ? null : s.selection,
        jokersThisQuestion: [...s.jokersThisQuestion, 'fiftyFifty'],
      }

    case 'audience':
      if (s.phase !== 'answering' || !s.available.audience) return s
      return {
        ...s,
        available: { ...s.available, audience: false },
        audience: a.result,
        jokersThisQuestion: [...s.jokersThisQuestion, 'audience'],
      }

    case 'phone':
      if (s.phase !== 'answering' || !s.available.phone) return s
      return {
        ...s,
        available: { ...s.available, phone: false },
        phoneHint: true,
        jokersThisQuestion: [...s.jokersThisQuestion, 'phone'],
      }
  }
}

/** "Karteikasten: 4 Fragen ein Fach weiter · 1 zurück in Fach 1 · 2 mit Joker unverändert" */
export function describeBoxMoves(log: readonly AnswerLog[]): string {
  const up = log.filter((l) => l.correct && l.jokers.length === 0).length
  const kept = log.filter((l) => l.correct && l.jokers.length > 0).length
  const reset = log.filter((l) => !l.correct).length
  const parts = [
    up > 0 && `${pluralize(up, 'Frage', 'Fragen')} ein Fach weiter`,
    reset > 0 && `${pluralize(reset, 'Frage', 'Fragen')} zurück in Fach 1`,
    kept > 0 && `${pluralize(kept, 'Frage', 'Fragen')} mit Joker unverändert`,
  ].filter(Boolean)
  return `Karteikasten: ${parts.join(' · ')}`
}
