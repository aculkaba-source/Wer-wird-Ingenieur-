import { pointsFor } from '../../lib/learn.ts'
import { survivalLevel } from '../../lib/survival.ts'
import { defaultRng, shuffle, type Rng } from '../../lib/random.ts'
import type { Question } from '../../lib/schema.ts'
import { isCorrectAnswer } from '../learn/learnState.ts'

export interface SurvivalItem {
  question: Question
  /** MC: display position → index in question.answers; empty for numeric */
  order: number[]
}

export interface SurvivalEntry {
  questionId: string
  /** MC: index in question.answers; numeric: the number entered */
  given: number
  correct: boolean
  /** euros earned */
  points: number
}

export type SurvivalOutcome = 'wrong' | 'quit' | 'exhausted'

export interface SurvivalState {
  current: SurvivalItem | null
  phase: 'answering' | 'feedback' | 'finished'
  log: SurvivalEntry[]
  outcome: SurvivalOutcome | null
}

export type SurvivalAction =
  | { type: 'answer'; given: number }
  /** item: the next question picked by the caller, null if none is left */
  | { type: 'next'; item: SurvivalItem | null }
  | { type: 'quit' }

export const toItem = (question: Question, rng: Rng = defaultRng): SurvivalItem => ({
  question,
  order: question.type === 'mc' ? shuffle([0, 1, 2, 3], rng) : [],
})

export function initSurvival(first: SurvivalItem | null): SurvivalState {
  return first
    ? { current: first, phase: 'answering', log: [], outcome: null }
    : { current: null, phase: 'finished', log: [], outcome: 'exhausted' }
}

/** Correct answers in a row so far: the length of the run. */
export const runLength = (s: SurvivalState): number => s.log.filter((l) => l.correct).length

/** The difficulty the next question aims for. */
export const currentLevel = (s: SurvivalState): number => survivalLevel(runLength(s))

export const lastEntry = (s: SurvivalState): SurvivalEntry | undefined =>
  s.phase === 'feedback' ? s.log.at(-1) : undefined

export function survivalReducer(s: SurvivalState, a: SurvivalAction): SurvivalState {
  switch (a.type) {
    case 'answer': {
      if (s.phase !== 'answering' || !s.current || !Number.isFinite(a.given)) return s
      const q = s.current.question
      const correct = isCorrectAnswer(q, a.given)
      return {
        ...s,
        phase: 'feedback',
        log: [...s.log, { questionId: q.id, given: a.given, correct, points: correct ? pointsFor(q) : 0 }],
        outcome: correct ? null : 'wrong',
      }
    }
    case 'next':
      if (s.phase !== 'feedback') return s
      if (s.outcome === 'wrong') return { ...s, phase: 'finished' }
      if (!a.item) return { ...s, phase: 'finished', outcome: 'exhausted' }
      return { ...s, current: a.item, phase: 'answering' }
    case 'quit':
      if (s.phase === 'finished' || s.outcome === 'wrong') return s
      return { ...s, phase: 'finished', outcome: 'quit' }
  }
}
