import type { Question } from '../lib/schema.ts'
import { formatNumber } from '../lib/numbers.ts'
import { MathText } from './MathText.tsx'
import { QuestionImage } from './QuestionImage.tsx'
import { Check, Cross } from './icons.tsx'

interface QuestionReviewProps {
  question: Question
  /** MC: index in answers; numeric: entered value; undefined = not answered */
  given?: number
  correct?: boolean
  showQuestion?: boolean
  /** the question was part of the round but not answered (exam) */
  unanswered?: boolean
}

/** Question with the given answer, the correct solution and the explanation (used in round summaries). */
export function QuestionReview({ question: q, given, correct, showQuestion = true, unanswered }: QuestionReviewProps) {
  return (
    <div className="space-y-3">
      {showQuestion && (
        <>
          <p className="text-lg leading-snug font-medium">
            <MathText text={q.question} />
          </p>
          {q.image && <QuestionImage path={q.image} />}
        </>
      )}
      <dl className="space-y-1.5">
        {unanswered && given === undefined && (
          <div className="flex items-start gap-2 text-red-700 dark:text-red-300">
            <Cross size={18} className="mt-0.5 shrink-0" />
            <div>
              <dt className="sr-only">Deine Antwort</dt>
              <dd>Nicht beantwortet</dd>
            </div>
          </div>
        )}
        {given !== undefined && correct === false && (
          <div className="flex items-start gap-2 text-red-700 dark:text-red-300">
            <Cross size={18} className="mt-0.5 shrink-0" />
            <div>
              <dt className="sr-only">Deine Antwort</dt>
              <dd>
                Deine Antwort: <AnswerText question={q} value={given} />
              </dd>
            </div>
          </div>
        )}
        <div className="flex items-start gap-2 text-emerald-700 dark:text-emerald-300">
          <Check size={18} className="mt-0.5 shrink-0" />
          <div>
            <dt className="sr-only">Richtige Lösung</dt>
            <dd>
              {given !== undefined && correct ? 'Deine Antwort war richtig: ' : 'Richtig: '}
              <AnswerText question={q} value={q.type === 'mc' ? q.correct : q.solution} />
            </dd>
          </div>
        </div>
      </dl>
      <div className="rounded-xl bg-slate-50 p-3 text-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
        <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">Erklärung</p>
        <p className="mt-1 leading-relaxed">
          <MathText text={q.explanation} />
        </p>
        {q.source && <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Quelle: {q.source}</p>}
      </div>
    </div>
  )
}

export function AnswerText({ question: q, value }: { question: Question; value: number }) {
  if (q.type === 'mc') return <MathText text={q.answers[value] ?? '–'} className="font-semibold" />
  return (
    <span className="font-semibold">
      {formatNumber(value)}
      {q.unit && (
        <>
          {' '}
          <MathText text={q.unit} />
        </>
      )}
    </span>
  )
}
