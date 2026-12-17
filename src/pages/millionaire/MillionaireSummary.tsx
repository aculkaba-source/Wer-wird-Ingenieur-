import { Link } from 'react-router'
import { QuestionList } from '../../components/QuestionList.tsx'
import { QuestionReview } from '../../components/QuestionReview.tsx'
import { Trophy } from '../../components/icons.tsx'
import type { JokerKind } from '../../lib/jokers.ts'
import { MAX_STAGES, prizeForStage } from '../../lib/millionaire.ts'
import { formatEuro } from '../../lib/numbers.ts'
import type { Subject } from '../../lib/schema.ts'
import { describeBoxMoves, type AnswerLog, type GameState, type Outcome } from './gameState.ts'

/** Stored with every game result (game_results.details). */
export interface MillionaireDetails {
  /** selected chapters, empty = all */
  chapters: string[]
  stages: number
  correctAnswers: number
  outcome: Outcome
  jokersUsed: JokerKind[]
  answers: AnswerLog[]
  quitQuestionId: string | null
}

interface SummaryProps {
  /** null for a round with questions from all subjects */
  subject: Subject | null
  subjectOf: (questionId: string) => Subject
  state: GameState
  /** new account balance once saved */
  konto: number | null
  saveError: boolean
  onRestart: () => void
}

export function MillionaireSummary({ subject, subjectOf, state, konto, saveError, onRestart }: SummaryProps) {
  const stages = state.items.length
  const wrong = state.log.filter((l) => !l.correct)
  const quitItem = state.outcome === 'quit' ? state.items[state.index] : null
  const questionById = new Map(state.items.map((i) => [i.question.id, i.question]))
  // in a round across all subjects every label names the subject of the question
  const subjectLabel = (questionId: string) => (subject === null ? ` · ${subjectOf(questionId).name}` : '')

  const title =
    state.outcome === 'won'
      ? stages === MAX_STAGES
        ? 'Die Million ist geknackt!'
        : `Alle ${stages} Fragen richtig!`
      : state.outcome === 'quit'
        ? state.index === 0
          ? 'Ausgestiegen vor der ersten Frage'
          : `Ausgestiegen nach Frage ${state.index}`
        : `Frage ${state.index + 1} war leider falsch`

  return (
    <main className="safe-page mx-auto max-w-3xl">
      <section className="show-bg animate-pop overflow-hidden rounded-3xl p-6 text-center shadow-lg sm:p-8">
        <Trophy size={40} className="mx-auto text-show-gold" />
        <h1 className="mt-3 text-2xl font-extrabold sm:text-3xl">{title}</h1>
        <p className="mt-4 text-sm tracking-wide text-indigo-200 uppercase">Dein Gewinn</p>
        <p className="text-4xl font-extrabold text-show-gold tabular-nums sm:text-5xl">{formatEuro(state.prize)}</p>
        <p className="mt-3 text-indigo-100">
          {state.log.filter((l) => l.correct).length} von {stages} Fragen richtig
          {state.outcome === 'wrong' &&
            state.index > 0 &&
            ` · gespielt um ${formatEuro(prizeForStage(state.index + 1))}`}
        </p>
        <p className="mt-2 text-sm text-indigo-200" aria-live="polite">
          {saveError
            ? 'Das Ergebnis konnte nicht gespeichert werden.'
            : konto === null
              ? 'Wird gespeichert …'
              : `Deinem Konto gutgeschrieben · Kontostand ${formatEuro(konto)}`}
        </p>
        {konto !== null && state.log.length > 0 && (
          <p className="mt-1 text-sm text-indigo-200">{describeBoxMoves(state.log)}</p>
        )}
      </section>

      {wrong.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-3 text-lg font-bold">Falsch beantwortet</h2>
          {wrong.map((l) => {
            const q = questionById.get(l.questionId)
            return q ? (
              <article key={l.questionId} className="card mb-3">
                <p className="mb-2 text-sm text-slate-500 dark:text-slate-400">
                  Frage {l.stage} · um {formatEuro(prizeForStage(l.stage))}
                  {subjectLabel(l.questionId)}
                </p>
                <QuestionReview question={q} given={l.given} correct={false} />
              </article>
            ) : null
          })}
        </section>
      )}

      {quitItem && (
        <section className="mt-6">
          <h2 className="mb-3 text-lg font-bold">Hier bist du ausgestiegen</h2>
          <article className="card">
            <p className="mb-2 text-sm text-slate-500 dark:text-slate-400">
              Frage {state.index + 1} · um {formatEuro(prizeForStage(state.index + 1))}
              {subjectLabel(quitItem.question.id)}
            </p>
            <QuestionReview question={quitItem.question} />
          </article>
        </section>
      )}

      {state.log.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-3 text-lg font-bold">Alle Fragen dieser Runde</h2>
          <QuestionList
            entries={state.log.flatMap((l) => {
              const q = questionById.get(l.questionId)
              return q
                ? [
                    {
                      key: l.questionId,
                      question: q,
                      label: `Frage ${l.stage} · ${formatEuro(prizeForStage(l.stage))}${subjectLabel(q.id)} · ${q.chapter}`,
                      given: l.given,
                      correct: l.correct,
                    },
                  ]
                : []
            })}
          />
        </section>
      )}

      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
        <button type="button" className="btn-primary" onClick={onRestart} disabled={konto === null && !saveError}>
          Nochmal spielen
        </button>
        {subject && (
          <Link to={`/fach/${subject.id}`} className="btn-secondary">
            Zur Fachübersicht
          </Link>
        )}
        <Link to="/" className="btn-secondary">
          Startseite
        </Link>
      </div>
    </main>
  )
}
