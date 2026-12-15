import type { Ref } from 'react'
import { formatEuro } from '../lib/numbers.ts'
import type { Question } from '../lib/schema.ts'
import { MathText } from './MathText.tsx'
import { AnswerText } from './QuestionReview.tsx'

interface AnswerFeedbackProps {
  question: Question
  correct: boolean
  /** euros earned with this answer */
  points: number
  /** e.g. how the card box changed */
  note?: string
  nextLabel: string
  onNext: () => void
  ref?: Ref<HTMLDivElement>
}

/** Shown right after an answer in the clean modes: right or wrong, the solution and the explanation. */
export function AnswerFeedback({ question: q, correct, points, note, nextLabel, onNext, ref }: AnswerFeedbackProps) {
  return (
    <div
      ref={ref}
      role="status"
      className={`card animate-pop space-y-3 border-l-4 ${correct ? 'border-l-emerald-500' : 'border-l-red-500'}`}
    >
      <p
        className={`flex flex-wrap items-baseline gap-x-3 text-2xl font-bold ${
          correct ? 'text-emerald-700 dark:text-emerald-300' : 'text-red-700 dark:text-red-300'
        }`}
      >
        {correct ? 'Richtig!' : 'Leider falsch.'}
        {points > 0 && (
          <span className="text-base font-semibold text-slate-600 dark:text-slate-300">+{formatEuro(points)}</span>
        )}
      </p>
      {!correct && (
        <p>
          Richtig wäre: <AnswerText question={q} value={q.type === 'mc' ? q.correct : q.solution} />
        </p>
      )}
      {note && <p className="text-sm text-slate-600 dark:text-slate-300">{note}</p>}
      <div className="rounded-xl bg-slate-50 p-3 leading-relaxed text-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
        <MathText text={q.explanation} />
        {q.source && <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Quelle: {q.source}</p>}
      </div>
      <div className="flex justify-end pt-1">
        <button type="button" autoFocus className="btn-primary w-full sm:w-auto" onClick={onNext}>
          {nextLabel}
        </button>
      </div>
    </div>
  )
}
