import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router'
import { Alert, ChevronRight, ClipboardCheck, Logo } from '../components/icons.tsx'
import { useAppData } from '../data/useAppData.ts'
import type { SubjectData } from '../data/loader.ts'
import { useLeitnerStates, useToday } from '../data/useProgress.ts'
import { ProgressBar } from '../components/Progress.tsx'
import { SyncBadge } from '../components/SyncBadge.tsx'
import { countResults, getKonto, getRecentResults } from '../db/repo.ts'
import { formatDateTime, pluralize } from '../lib/format.ts'
import { summarizeProgress, type LeitnerState } from '../lib/leitner.ts'
import { formatEuro } from '../lib/numbers.ts'

const MODE_NAMES: Record<string, string> = { millionaire: 'Millionär', learn: 'Lernmodus' }

export function HomePage() {
  const { data } = useAppData()
  const konto = useLiveQuery(() => getKonto(), [], 0)
  const games = useLiveQuery(() => countResults(), [], 0)
  const recent = useLiveQuery(() => getRecentResults(5), [], [])
  const states = useLeitnerStates()
  const today = useToday()

  const errorCount =
    data.globalIssues.filter((i) => i.severity === 'error').length +
    data.subjects.reduce((n, s) => n + s.issues.filter((i) => i.severity === 'error').length, 0)
  const subjectName = (id: string) => data.subjects.find((s) => s.subject.id === id)?.subject.name ?? id

  return (
    <main className="safe-page mx-auto max-w-4xl">
      <header className="flex flex-wrap items-center justify-between gap-3 py-2">
        <div className="flex items-center gap-3">
          <Logo size={44} />
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Wer wird Ingenieur?</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">Spielerisch lernen fürs Maschinenbaustudium</p>
          </div>
        </div>
        <SyncBadge />
      </header>

      <section className="card mt-4 flex flex-wrap items-end justify-between gap-4" aria-label="Konto">
        <div>
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Dein Konto</p>
          <p className="text-3xl font-bold tabular-nums sm:text-4xl">{formatEuro(konto)}</p>
        </div>
        <p className="text-sm text-slate-500 dark:text-slate-400">{pluralize(games, 'Runde', 'Runden')} gespielt</p>
      </section>

      <section className="mt-8">
        <h2 className="mb-3 text-lg font-bold">Deine Fächer</h2>
        <ul className="grid gap-3 md:grid-cols-2">
          {data.subjects.map((s) => (
            <li key={s.subject.id}>
              <SubjectCard data={s} states={states} today={today} />
            </li>
          ))}
        </ul>
        {data.subjects.length === 0 && (
          <p className="card text-slate-600 dark:text-slate-300">
            Noch keine Fächer. Trage sie in <code>public/data/subjects.json</code> ein.
          </p>
        )}
      </section>

      {recent.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-lg font-bold">Letzte Runden</h2>
          <ul className="card divide-y divide-slate-100 p-0 dark:divide-slate-800">
            {recent.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="truncate font-medium">
                    {subjectName(r.subjectId)} · {MODE_NAMES[r.mode] ?? r.mode}
                  </p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">{formatDateTime(r.createdAt)}</p>
                </div>
                <span className="font-semibold tabular-nums">
                  {r.mode === 'learn' ? '+' : ''}
                  {formatEuro(r.score)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer className="mt-10 flex justify-center">
        <Link to="/fragen-check" className="btn-secondary">
          <ClipboardCheck size={18} />
          Fragen-Check
          {errorCount > 0 && (
            <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">{errorCount}</span>
          )}
        </Link>
      </footer>
    </main>
  )
}

function SubjectCard({
  data: s,
  states,
  today,
}: {
  data: SubjectData
  states: Map<string, LeitnerState> | undefined
  today: string
}) {
  const errors = s.issues.filter((i) => i.severity === 'error').length
  const count = s.questions.length
  const progress = states
    ? summarizeProgress(
        s.questions.map((q) => q.id),
        states,
        today,
      )
    : null
  return (
    <Link
      to={`/fach/${s.subject.id}`}
      className="card flex min-h-24 items-center gap-4 transition hover:border-accent-300 hover:shadow-md active:scale-[0.99] dark:hover:border-accent-700"
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-lg font-semibold">{s.subject.name}</h3>
          <ExamTag examThisTerm={s.subject.examThisTerm} />
        </div>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {count > 0
            ? `${pluralize(count, 'Frage', 'Fragen')} · ${pluralize(s.chapters.length, 'Kapitel', 'Kapitel')}`
            : 'Noch keine Fragen'}
        </p>
        {progress && count > 0 && (
          <div className="mt-3">
            <ProgressBar value={progress.weighted} label={`Fortschritt ${s.subject.name}`} />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="text-slate-600 dark:text-slate-300">
                {progress.mastered} von {count} gemeistert
              </span>
              <DueBadge due={progress.due} />
            </div>
          </div>
        )}
        {errors > 0 && (
          <p className="mt-1 flex items-center gap-1 text-sm font-medium text-red-600 dark:text-red-400">
            <Alert size={16} /> {pluralize(errors, 'Fehler', 'Fehler')} in der Fragendatei
          </p>
        )}
      </div>
      <ChevronRight className="shrink-0 text-slate-400" />
    </Link>
  )
}

export function DueBadge({ due }: { due: number }) {
  return due > 0 ? (
    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900 dark:bg-amber-900/60 dark:text-amber-100">
      {due} heute fällig
    </span>
  ) : (
    <span className="text-xs text-slate-500 dark:text-slate-400">nichts fällig</span>
  )
}

export function ExamTag({ examThisTerm }: { examThisTerm: boolean }) {
  return examThisTerm ? (
    <span className="rounded-full bg-accent-50 px-2.5 py-0.5 text-xs font-medium text-accent-700 dark:bg-accent-950 dark:text-accent-200">
      Prüfung dieses Semester
    </span>
  ) : (
    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
      Prüfung später
    </span>
  )
}
