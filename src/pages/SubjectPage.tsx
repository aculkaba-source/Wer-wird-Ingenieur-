import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { Alert, Cards, Check, ChevronLeft, Trophy } from '../components/icons.tsx'
import { BoxCounts, ProgressBar } from '../components/Progress.tsx'
import { useSubject } from '../data/useAppData.ts'
import { useLeitnerStates, useNewAllowance, useToday } from '../data/useProgress.ts'
import { getBestScore } from '../db/repo.ts'
import { chaptersFromSearch, chaptersToSearch, filterByChapters } from '../lib/chapters.ts'
import { percentOf, pluralize } from '../lib/format.ts'
import { planLearnSession } from '../lib/learn.ts'
import { describeDue, summarizeProgress } from '../lib/leitner.ts'
import { MAX_STAGES, prizeForStage } from '../lib/millionaire.ts'
import { formatEuro } from '../lib/numbers.ts'
import { DueBadge, ExamTag } from './HomePage.tsx'
import { NotFoundPage } from './NotFoundPage.tsx'

const UPCOMING_MODES = [
  { name: 'Prüfungssimulation', text: 'Mit Zeitlimit und Note' },
  { name: 'Survival', text: 'Bis zum ersten Fehler' },
  { name: 'Schwächen-Training', text: 'Deine kniffligsten Fragen' },
]

export function SubjectPage() {
  const { subjectId } = useParams()
  const subject = useSubject(subjectId)
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [selected, setSelected] = useState<string[]>(() =>
    subject ? chaptersFromSearch(searchParams, subject.chapters) : [],
  )
  const best = useLiveQuery(() => (subjectId ? getBestScore(subjectId, 'millionaire') : null), [subjectId], null)
  const today = useToday()
  const states = useLeitnerStates(subjectId)
  const newAllowance = useNewAllowance(subjectId ?? '', today)

  if (!subject) return <NotFoundPage />

  const { chapters, questions } = subject
  const pool = filterByChapters(questions, selected)
  const stages = Math.min(MAX_STAGES, pool.length)
  const errors = subject.issues.filter((i) => i.severity === 'error').length
  const progress = states
    ? summarizeProgress(
        questions.map((q) => q.id),
        states,
        today,
      )
    : null
  const plan = states && newAllowance ? planLearnSession(pool, states, today, newAllowance.allowance) : null

  const toggle = (chapter: string) => {
    setSelected((prev) => {
      const next = prev.includes(chapter) ? prev.filter((c) => c !== chapter) : [...prev, chapter]
      return next.length === chapters.length ? [] : next
    })
  }
  const countIn = (chapter: string) => questions.filter((q) => q.chapter === chapter).length

  return (
    <main className="safe-page mx-auto max-w-4xl">
      <Link to="/" className="link-back">
        <ChevronLeft size={18} /> Alle Fächer
      </Link>
      <header className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{subject.subject.name}</h1>
        <ExamTag examThisTerm={subject.subject.examThisTerm} />
      </header>
      <p className="mt-1 text-slate-500 dark:text-slate-400">
        {questions.length > 0
          ? `${pluralize(questions.length, 'Frage', 'Fragen')} in ${pluralize(chapters.length, 'Kapitel', 'Kapiteln')}`
          : 'Für dieses Fach gibt es noch keine Fragen.'}
      </p>
      {errors > 0 && (
        <Link
          to="/fragen-check"
          className="mt-3 flex items-center gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:bg-red-950 dark:text-red-200"
        >
          <Alert size={18} /> {pluralize(errors, 'Problem', 'Probleme')} in der Fragendatei – fehlerhafte Fragen werden
          übersprungen. Zum Fragen-Check
        </Link>
      )}

      {questions.length === 0 ? (
        <section className="card mt-6 text-slate-600 dark:text-slate-300">
          <p>
            Lege die Fragen in{' '}
            <code className="font-mono text-sm">public/data/questions/{subject.subject.id}.json</code> ab. Wie das geht,
            steht in der README.
          </p>
        </section>
      ) : (
        <>
          {progress && (
            <section className="card mt-6" aria-labelledby="progress-title">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 id="progress-title" className="text-lg font-bold">
                  Dein Fortschritt
                </h2>
                <span className="text-2xl font-bold tabular-nums">{percentOf(progress.weighted)}</span>
              </div>
              <ProgressBar value={progress.weighted} label="Fortschritt im Fach" className="mt-2" />
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="text-slate-600 dark:text-slate-300">
                  {progress.mastered} von {progress.total} gemeistert
                </span>
                <DueBadge due={progress.due} />
              </div>
              <div className="mt-4">
                <BoxCounts summary={progress} />
              </div>
            </section>
          )}

          {chapters.length > 1 && (
            <section className="card mt-6" aria-labelledby="chapters-title">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 id="chapters-title" className="text-lg font-bold">
                  Kapitel
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {pluralize(pool.length, 'Frage', 'Fragen')} ausgewählt
                </p>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <ChapterChip label="Alle Kapitel" active={selected.length === 0} onClick={() => setSelected([])} />
                {chapters.map((c) => (
                  <ChapterChip
                    key={c}
                    label={c}
                    count={countIn(c)}
                    active={selected.includes(c)}
                    onClick={() => toggle(c)}
                  />
                ))}
              </div>
            </section>
          )}

          <section className="mt-6" aria-labelledby="modes-title">
            <h2 id="modes-title" className="mb-3 text-lg font-bold">
              Modus wählen
            </h2>
            <div className="grid gap-3 md:grid-cols-2">
              <button
                type="button"
                disabled={pool.length === 0}
                onClick={() => navigate(`/fach/${subject.subject.id}/millionaer${chaptersToSearch(selected)}`)}
                className="group relative overflow-hidden rounded-2xl p-5 text-left text-white shadow-md transition show-bg active:scale-[0.99] disabled:opacity-50 md:col-span-2"
              >
                <span className="flex items-center gap-2 text-xl font-bold">
                  <Trophy size={22} className="text-show-gold" /> Millionär
                </span>
                <span className="mt-1 block text-indigo-100">
                  {stages === MAX_STAGES
                    ? '15 Fragen mit steigender Schwierigkeit, drei Joker und zwei Sicherheitsstufen.'
                    : `Kurzes Spiel: ${pluralize(stages, 'Frage', 'Fragen')} in der Auswahl – höchstens ${formatEuro(prizeForStage(stages))}.`}
                </span>
                {best !== null && (
                  <span className="mt-2 block text-sm text-indigo-200">
                    Bester Gewinn in diesem Fach: {formatEuro(best)}
                  </span>
                )}
                <span className="mt-4 inline-flex min-h-12 items-center rounded-full bg-show-gold px-6 font-bold text-slate-950 transition group-hover:brightness-110">
                  Spiel starten
                </span>
              </button>
              <LearnCard
                plan={plan}
                newLimit={newAllowance?.limit ?? null}
                nextDue={progress?.nextDue ?? null}
                today={today}
                onStart={() => navigate(`/fach/${subject.subject.id}/lernen${chaptersToSearch(selected)}`)}
              />
              {UPCOMING_MODES.map((m) => (
                <div
                  key={m.name}
                  className="rounded-2xl border border-dashed border-slate-300 p-4 text-slate-400 dark:border-slate-700 dark:text-slate-500"
                >
                  <p className="font-semibold">{m.name}</p>
                  <p className="text-sm">{m.text} – bald verfügbar</p>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </main>
  )
}

function LearnCard({
  plan,
  newLimit,
  nextDue,
  today,
  onStart,
}: {
  plan: ReturnType<typeof planLearnSession> | null
  newLimit: number | null
  nextDue: string | null
  today: string
  onStart: () => void
}) {
  const due = plan?.due.length ?? 0
  const fresh = plan?.fresh.length ?? 0
  const total = due + fresh
  const limitReached = plan !== null && fresh === 0 && plan.freshAvailable > 0
  return (
    <div className="card flex flex-col md:col-span-2">
      <p className="flex items-center gap-2 text-xl font-bold">
        <Cards size={22} className="text-accent-600 dark:text-accent-400" /> Lernmodus
      </p>
      <p className="mt-1 text-slate-600 dark:text-slate-300">
        Karteikarten nach dem Leitner-System: fällige Fragen und neue Fragen, ohne Zeitdruck und mit Erklärung nach
        jeder Antwort.
      </p>
      {plan && (
        <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-200" aria-live="polite">
          {total > 0
            ? [due > 0 && `${due} fällig`, fresh > 0 && `${fresh} ${fresh === 1 ? 'neue Frage' : 'neue Fragen'}`]
                .filter(Boolean)
                .join(' · ')
            : 'Für heute ist in dieser Auswahl alles erledigt.'}
          {total === 0 && nextDue && ` Die nächsten Fragen sind ${describeDue(nextDue, today)} dran.`}
          {limitReached && newLimit !== null && (
            <span className="block font-normal text-slate-500 dark:text-slate-400">
              Tageslimit von {newLimit} neuen Fragen erreicht – morgen kommen weitere dazu.
            </span>
          )}
        </p>
      )}
      <button type="button" className="btn-primary mt-4 self-start" disabled={total === 0} onClick={onStart}>
        Lernen starten
      </button>
    </div>
  )
}

function ChapterChip({
  label,
  count,
  active,
  onClick,
}: {
  label: string
  count?: number
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`chip ${
        active
          ? 'border-accent-600 bg-accent-600 text-white dark:border-accent-500 dark:bg-accent-500'
          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
      }`}
    >
      {active && <Check size={16} />}
      {label}
      {count !== undefined && <span className={active ? 'text-white/80' : 'text-slate-400'}>{count}</span>}
    </button>
  )
}
