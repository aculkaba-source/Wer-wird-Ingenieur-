import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router'
import { QuestionReview } from '../../components/QuestionReview.tsx'
import { Check } from '../../components/icons.tsx'
import { getKonto } from '../../db/repo.ts'
import { pluralize } from '../../lib/format.ts'
import { formatEuro } from '../../lib/numbers.ts'
import type { Subject } from '../../lib/schema.ts'
import { mainLog, type LearnState } from './learnState.ts'

/** Stored with every Lernmodus result (game_results.details). */
export interface LearnDetails {
  /** selected chapters, empty = all */
  chapters: string[]
  /** questions planned for the session */
  planned: number
  answered: number
  correct: number
  repeated: number
  repeatedCorrect: number
}

interface LearnSummaryProps {
  subject: Subject
  state: LearnState
  saveError: boolean
}

export function LearnSummary({ subject, state, saveError }: LearnSummaryProps) {
  const konto = useLiveQuery(() => getKonto(), [], null)
  const main = mainLog(state)
  const correct = main.filter((l) => l.correct).length
  const wrong = main.filter((l) => !l.correct)
  const repeat = state.log.filter((l) => l.round === 'repeat')
  const points = main.reduce((sum, l) => sum + l.points, 0)
  const complete = main.length === state.items.length
  const questionById = new Map(state.items.map((i) => [i.question.id, i.question]))
  const repeatResult = new Map(repeat.map((l) => [l.questionId, l.correct]))

  if (main.length === 0) {
    return (
      <main className="safe-page mx-auto max-w-2xl">
        <section className="card mt-6 text-center">
          <h1 className="text-2xl font-bold">Keine Frage beantwortet</h1>
          <p className="mt-2 text-slate-600 dark:text-slate-300">Deine fälligen Fragen warten weiter auf dich.</p>
          <Link to={`/fach/${subject.id}`} className="btn-primary mt-6">
            Zur Fachübersicht
          </Link>
        </section>
      </main>
    )
  }

  return (
    <main className="safe-page mx-auto max-w-3xl">
      <section className="card animate-pop text-center">
        <Check size={40} className="mx-auto text-emerald-600 dark:text-emerald-400" />
        <h1 className="mt-3 text-2xl font-extrabold sm:text-3xl">
          {complete ? 'Lernrunde geschafft!' : 'Lernrunde beendet'}
        </h1>
        <p className="mt-1 text-slate-600 dark:text-slate-300">
          {subject.name} · {pluralize(main.length, 'Frage', 'Fragen')} beantwortet
          {!complete && ` von ${state.items.length}`}
        </p>

        <dl className="mt-6 grid grid-cols-3 gap-3">
          <Stat label="Richtig" value={String(correct)} tone="good" />
          <Stat label="Falsch" value={String(wrong.length)} tone={wrong.length > 0 ? 'bad' : 'neutral'} />
          <Stat label="Verdient" value={`+${formatEuro(points)}`} tone="neutral" />
        </dl>

        <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">
          Karteikasten:{' '}
          {[
            correct > 0 && `${pluralize(correct, 'Frage', 'Fragen')} ein Fach weiter`,
            wrong.length > 0 && `${pluralize(wrong.length, 'Frage', 'Fragen')} zurück in Fach 1`,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
        {repeat.length > 0 && (
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Wiederholung: {repeat.filter((l) => l.correct).length} von {repeat.length} richtig
          </p>
        )}
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400" aria-live="polite">
          {saveError
            ? 'Achtung: Nicht alles konnte gespeichert werden.'
            : konto !== null && `Kontostand ${formatEuro(konto)}`}
        </p>
      </section>

      {wrong.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-3 text-lg font-bold">Falsch beantwortet</h2>
          {wrong.map((l) => {
            const q = questionById.get(l.questionId)
            if (!q) return null
            const again = repeatResult.get(l.questionId)
            return (
              <article key={l.questionId} className="card mb-3">
                <p className="mb-2 text-sm text-slate-500 dark:text-slate-400">
                  {q.chapter}
                  {again !== undefined && ` · in der Wiederholung ${again ? 'richtig' : 'wieder falsch'}`}
                </p>
                <QuestionReview question={q} given={l.given} correct={false} />
              </article>
            )
          })}
        </section>
      )}

      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
        <Link to={`/fach/${subject.id}`} className="btn-primary">
          Zur Fachübersicht
        </Link>
        <Link to="/" className="btn-secondary">
          Startseite
        </Link>
      </div>
    </main>
  )
}

function Stat({ label, value, tone }: { label: string; value: string; tone: 'good' | 'bad' | 'neutral' }) {
  const color =
    tone === 'good'
      ? 'text-emerald-700 dark:text-emerald-300'
      : tone === 'bad'
        ? 'text-red-700 dark:text-red-300'
        : 'text-slate-900 dark:text-slate-100'
  return (
    <div className="rounded-xl bg-slate-50 px-2 py-3 dark:bg-slate-800/60">
      <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</dt>
      <dd className={`text-lg font-bold break-words tabular-nums sm:text-2xl ${color}`}>{value}</dd>
    </div>
  )
}
