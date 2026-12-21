import type { Ref } from 'react'
import { formatEuro } from '../lib/numbers.ts'
import type { Question } from '../lib/schema.ts'
import { Check, Cross } from './icons.tsx'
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
      className="animate-pop space-y-3 rounded-[22px] border border-white/10 bg-zinc-900/85 p-5 backdrop-blur-2xl md:p-6"
    >
      <p
        className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-2xl font-bold ${
          correct ? 'text-emerald-300' : 'text-red-300'
        }`}
      >
        <span
          className={`grid size-8 place-items-center rounded-full text-white ${correct ? 'bg-emerald-500' : 'bg-red-500'}`}
          aria-hidden="true"
        >
          {correct ? <Check size={18} strokeWidth={3} /> : <Cross size={18} strokeWidth={3} />}
        </span>
        {correct ? 'Richtig!' : 'Leider falsch.'}
        {points > 0 && <span className="text-base font-semibold text-zinc-300">+{formatEuro(points)}</span>}
      </p>
      {!correct && (
        <p>
          Richtig wäre: <AnswerText question={q} value={q.type === 'mc' ? q.correct : q.solution} />
        </p>
      )}
      {note && <p className="text-sm text-zinc-400">{note}</p>}
      <div className="rounded-2xl bg-white/[0.06] p-4 leading-relaxed text-zinc-200">
        <MathText text={q.explanation} />
        {q.source && <p className="mt-2 text-xs text-zinc-400">Quelle: {q.source}</p>}
      </div>
      <div className="flex justify-end pt-1">
        <button type="button" autoFocus className="btn-primary w-full sm:w-auto" onClick={onNext}>
          {nextLabel}
        </button>
      </div>
    </div>
  )
}
