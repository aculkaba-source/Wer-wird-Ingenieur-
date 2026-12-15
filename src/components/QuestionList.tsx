import type { Question } from '../lib/schema.ts'
import { MathText } from './MathText.tsx'
import { QuestionReview } from './QuestionReview.tsx'
import { Check, ChevronDown, Cross } from './icons.tsx'

export interface QuestionListEntry {
  key: string
  question: Question
  /** small line above the question, e.g. "Frage 3 · Statik" */
  label: string
  /** undefined = not answered */
  given?: number
  correct: boolean
}

/** All questions of a round, each opening to the answer, the solution and the explanation. */
export function QuestionList({ entries }: { entries: readonly QuestionListEntry[] }) {
  return (
    <ul className="card divide-y divide-slate-100 p-0 dark:divide-slate-800">
      {entries.map((e) => (
        <li key={e.key}>
          <details className="group">
            <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-5 py-3 [&::-webkit-details-marker]:hidden">
              {e.correct ? (
                <Check size={20} className="shrink-0 text-emerald-600 dark:text-emerald-400" aria-label="richtig" />
              ) : (
                <Cross
                  size={20}
                  className="shrink-0 text-red-600 dark:text-red-400"
                  aria-label={e.given === undefined ? 'nicht beantwortet' : 'falsch'}
                />
              )}
              <span className="min-w-0 flex-1">
                <span className="block text-sm text-slate-500 dark:text-slate-400">{e.label}</span>
                <span className="line-clamp-2">
                  <MathText text={e.question.question} />
                </span>
              </span>
              <ChevronDown size={18} className="shrink-0 text-slate-400 transition group-open:rotate-180" />
            </summary>
            <div className="px-5 pb-4">
              <QuestionReview
                question={e.question}
                given={e.given}
                correct={e.correct}
                unanswered={e.given === undefined}
              />
            </div>
          </details>
        </li>
      ))}
    </ul>
  )
}
