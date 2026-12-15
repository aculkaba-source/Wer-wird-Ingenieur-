import { useEffect } from 'react'
import { Link } from 'react-router'
import { QuestionList } from '../../components/QuestionList.tsx'
import { QuestionReview } from '../../components/QuestionReview.tsx'
import { Exam } from '../../components/icons.tsx'
import type { SaveGameResult } from '../../db/repo.ts'
import { celebrate } from '../../lib/confetti.ts'
import { formatClock, formatGrade } from '../../lib/exam.ts'
import { pluralize } from '../../lib/format.ts'
import { formatEuro } from '../../lib/numbers.ts'
import type { Subject } from '../../lib/schema.ts'
import { playSound } from '../../lib/sound.ts'
import { evaluateExam, type ExamState } from './examState.ts'

interface ExamSummaryProps {
  subject: Subject
  state: ExamState
  gradeScale: readonly number[] | undefined
  saved: SaveGameResult | null
  saveError: boolean
  onRestart: () => void
}

export function ExamSummary({ subject, state, gradeScale, saved, saveError, onRestart }: ExamSummaryProps) {
  const { score, entries, points, durationMs } = evaluateExam(state, gradeScale)
  const unanswered = score.total - score.answered
  const passed = score.grade <= 4
  const perfect = score.correct === score.total
  const missed = state.items.map((item, i) => ({ item, entry: entries[i], n: i + 1 })).filter((x) => !x.entry.correct)
  const up = score.correct
  const down = score.answered - score.correct
  // a very good grade (1,0 or 1,3) deserves a small celebration
  const excellent = score.grade <= 1.3
  useEffect(() => {
    if (!excellent) return
    playSound('win')
    celebrate()
  }, [excellent])

  return (
    <main className="safe-page mx-auto max-w-3xl">
      <section className="card animate-pop text-center">
        <Exam size={40} className="mx-auto text-accent-600 dark:text-accent-400" />
        <h1 className="mt-2 text-2xl font-extrabold sm:text-3xl">
          {state.finished?.timedOut ? 'Die Zeit ist abgelaufen' : 'Prüfung abgegeben'}
        </h1>
        <p className="mt-1 text-slate-600 dark:text-slate-300">
          {subject.name} · {pluralize(score.total, 'Frage', 'Fragen')}
        </p>

        <div className="mt-6 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-slate-50 px-3 py-4 dark:bg-slate-800/60">
            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Note</p>
            <p
              className={`text-4xl font-extrabold tabular-nums sm:text-5xl ${
                passed ? 'text-emerald-700 dark:text-emerald-300' : 'text-red-700 dark:text-red-300'
              }`}
              data-testid="exam-grade"
            >
              {formatGrade(score.grade)}
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 px-3 py-4 dark:bg-slate-800/60">
            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Ergebnis</p>
            <p className="text-4xl font-extrabold tabular-nums sm:text-5xl">{Math.round(score.percent)} %</p>
          </div>
        </div>

        <p className="mt-4 text-slate-700 dark:text-slate-200">
          {score.correct} von {score.total} richtig
          {unanswered > 0 && ` · ${pluralize(unanswered, 'Frage', 'Fragen')} nicht beantwortet`}
        </p>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Bearbeitungszeit {formatClock(durationMs)} von {formatClock(state.deadline - state.startedAt)} Minuten
        </p>
        {perfect && <p className="mt-3 text-lg font-bold text-emerald-700 dark:text-emerald-300">Fehlerfrei! 🎓</p>}
        <p className="mt-3 text-sm text-slate-600 dark:text-slate-300" aria-live="polite">
          {saveError
            ? 'Das Ergebnis konnte nicht gespeichert werden.'
            : saved
              ? `+${formatEuro(points)} · Kontostand ${formatEuro(saved.konto)}`
              : 'Wird gespeichert …'}
        </p>
        {saved && saved.changes.length > 0 && (
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Karteikasten:{' '}
            {[
              up > 0 && `${pluralize(up, 'Frage', 'Fragen')} ein Fach weiter`,
              down > 0 && `${pluralize(down, 'Frage', 'Fragen')} zurück in Fach 1`,
            ]
              .filter(Boolean)
              .join(' · ')}
            {unanswered > 0 && ' · unbeantwortete Fragen bleiben, wo sie sind'}
          </p>
        )}
      </section>

      {missed.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-3 text-lg font-bold">Falsch oder nicht beantwortet</h2>
          {missed.map(({ item, entry, n }) => (
            <article key={item.question.id} className="card mb-3">
              <p className="mb-2 text-sm text-slate-500 dark:text-slate-400">
                Frage {n} · {item.question.chapter}
              </p>
              <QuestionReview
                question={item.question}
                given={entry.given ?? undefined}
                correct={false}
                unanswered={entry.given === null}
              />
            </article>
          ))}
        </section>
      )}

      <section className="mt-6">
        <h2 className="mb-3 text-lg font-bold">Alle Fragen der Prüfung</h2>
        <QuestionList
          entries={state.items.map((item, i) => ({
            key: item.question.id,
            question: item.question,
            label: `Frage ${i + 1} · ${item.question.chapter} · Schwierigkeit ${item.question.difficulty}/5`,
            given: entries[i].given ?? undefined,
            correct: entries[i].correct,
          }))}
        />
      </section>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
        <button type="button" className="btn-primary" onClick={onRestart} disabled={!saved && !saveError}>
          Neue Prüfung
        </button>
        <Link to={`/fach/${subject.id}`} className="btn-secondary">
          Zur Fachübersicht
        </Link>
        <Link to="/" className="btn-secondary">
          Startseite
        </Link>
      </div>
    </main>
  )
}
