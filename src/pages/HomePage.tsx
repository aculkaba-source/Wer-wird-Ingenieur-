import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router'
import { Alert, ChevronRight, ClipboardCheck, Flame, Logo, Medal, Settings, Trophy } from '../components/icons.tsx'
import { useAppData } from '../data/useAppData.ts'
import type { SubjectData } from '../data/loader.ts'
import { useMotivation, type Motivation } from '../data/useMotivation.ts'
import { useLeitnerStates, useToday } from '../data/useProgress.ts'
import { useSettings } from '../data/useSettings.ts'
import { CountUp } from '../components/CountUp.tsx'
import { InstallHint } from '../components/InstallHint.tsx'
import { ProgressBar } from '../components/Progress.tsx'
import { SyncBadge } from '../components/SyncBadge.tsx'
import type { GameResult } from '../db/db.ts'
import { getBestScore, getRecentResults } from '../db/repo.ts'
import { formatGrade } from '../lib/exam.ts'
import { formatDateTime, pluralize } from '../lib/format.ts'
import { ALL_SUBJECTS_ID, ALL_SUBJECTS_NAME } from '../lib/millionaire.ts'
import { summarizeProgress, type LeitnerState } from '../lib/leitner.ts'
import { examCountdown, examDateOf, formatGoal, STREAK_MIN_ANSWERS } from '../lib/motivation.ts'
import { formatEuro } from '../lib/numbers.ts'
import { syncConfigured } from '../sync/client.ts'

const MODE_NAMES: Record<string, string> = {
  millionaire: 'Millionär',
  learn: 'Lernmodus',
  exam: 'Prüfungssimulation',
  survival: 'Survival',
  weakness: 'Schwächen-Training',
}

/** "Note 2,3", "7 in Folge" … */
function roundNote(r: GameResult): string | null {
  const d = (r.details ?? {}) as Record<string, unknown>
  if (r.mode === 'exam' && typeof d.grade === 'number') return `Note ${formatGrade(d.grade)}`
  if (r.mode === 'survival' && typeof d.correct === 'number') return `${d.correct} in Folge`
  return null
}

export function HomePage() {
  const { data } = useAppData()
  const motivation = useMotivation()
  const settings = useSettings()
  const recent = useLiveQuery(() => getRecentResults(5), [], [])
  const states = useLeitnerStates()
  const today = useToday()

  const errorCount =
    data.globalIssues.filter((i) => i.severity === 'error').length +
    data.subjects.reduce((n, s) => n + s.issues.filter((i) => i.severity === 'error').length, 0)
  const subjectName = (id: string) =>
    id === ALL_SUBJECTS_ID ? ALL_SUBJECTS_NAME : (data.subjects.find((s) => s.subject.id === id)?.subject.name ?? id)
  const playable = data.subjects.filter((s) => s.questions.length > 0).length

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
        <div className="flex items-center gap-2">
          <SyncBadge />
          <Link
            to="/einstellungen"
            className="grid size-11 shrink-0 place-items-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            aria-label="Einstellungen"
            title="Einstellungen"
          >
            <Settings size={20} />
          </Link>
        </div>
      </header>

      <InstallHint />

      {motivation && <Dashboard motivation={motivation} />}

      {playable >= 2 && <MixedMillionaireCard subjects={playable} />}

      <section className="mt-8">
        <h2 className="mb-3 text-lg font-bold">Deine Fächer</h2>
        <ul className="grid gap-3 md:grid-cols-2">
          {data.subjects.map((s) => (
            <li key={s.subject.id}>
              <SubjectCard
                data={s}
                states={states}
                today={today}
                examDate={examDateOf(s.subject, settings?.examDates ?? {})}
              />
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
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {formatDateTime(r.createdAt)}
                    {roundNote(r) && ` · ${roundNote(r)}`}
                  </p>
                </div>
                <span className="font-semibold tabular-nums">
                  {r.mode === 'millionaire' ? '' : '+'}
                  {formatEuro(r.score)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer className="mt-10 flex flex-wrap justify-center gap-3">
        <Link to="/einstellungen" className="btn-secondary">
          <Settings size={18} />
          Einstellungen
        </Link>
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

function Dashboard({ motivation: m }: { motivation: Motivation }) {
  const goalProgress = m.konto / m.goal
  const latest = m.badges
    .filter((b) => b.earned)
    .sort((a, b) => (b.earnedAt ?? '').localeCompare(a.earnedAt ?? ''))
    .slice(0, 5)
  return (
    <div className="mt-4 grid gap-3 md:grid-cols-2">
      <section className="card md:col-span-2" aria-label="Konto">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
          <div>
            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Dein Konto</p>
            <p className="text-3xl font-bold tabular-nums sm:text-4xl" data-testid="konto">
              <CountUp value={m.konto} memoryKey="konto" format={formatEuro} />
            </p>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {pluralize(m.roundsPlayed, 'Runde', 'Runden')} gespielt
          </p>
        </div>
        <div className="mt-4">
          <div className="mb-1.5 flex flex-wrap justify-between gap-x-3 text-sm">
            <span className="font-semibold">
              {m.goal === 1_000_000 ? 'Weg zur Million' : `Nächstes Ziel: ${formatGoal(m.goal)}`}
            </span>
            <span className="text-slate-500 tabular-nums dark:text-slate-400">noch {formatEuro(m.goal - m.konto)}</span>
          </div>
          <ProgressBar value={goalProgress} label={`Fortschritt zum Ziel ${formatEuro(m.goal)}`} className="h-3" />
        </div>
      </section>

      <section className="card flex items-center gap-4" aria-label="Streak">
        <span
          className={`grid size-14 shrink-0 place-items-center rounded-2xl ${
            m.streak.current > 0
              ? 'bg-orange-100 text-orange-600 dark:bg-orange-950 dark:text-orange-300'
              : 'bg-slate-100 text-slate-400 dark:bg-slate-800'
          }`}
        >
          <Flame size={30} />
        </span>
        <div className="min-w-0">
          <p className="text-2xl font-bold tabular-nums" data-testid="streak">
            {pluralize(m.streak.current, 'Tag', 'Tage')}
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {m.streak.todayDone
              ? 'Heute geschafft – weiter so!'
              : `Heute ${m.streak.today} von ${STREAK_MIN_ANSWERS} Fragen${m.streak.current > 0 ? ', damit die Serie hält' : ''}`}
          </p>
          {!m.streak.todayDone && (
            <ProgressBar value={m.streak.today / STREAK_MIN_ANSWERS} label="Fragen heute" className="mt-2 max-w-48" />
          )}
        </div>
      </section>

      <Link
        to="/abzeichen"
        className="card flex items-center gap-4 transition hover:border-accent-300 hover:shadow-md dark:hover:border-accent-700"
        aria-label={`Abzeichen: ${m.earnedCount} von ${m.badges.length} erreicht`}
      >
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-amber-100 text-amber-600 dark:bg-amber-950 dark:text-amber-300">
          <Medal size={30} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-2xl font-bold tabular-nums">
            {m.earnedCount} <span className="text-base font-medium text-slate-500">von {m.badges.length}</span>
          </p>
          <p className="truncate text-sm text-slate-600 dark:text-slate-300">
            {latest.length > 0 ? (
              <span aria-hidden="true" className="text-lg">
                {latest.map((b) => b.icon).join(' ')}
              </span>
            ) : (
              'Abzeichen – spiel deine erste Runde'
            )}
          </p>
        </div>
        <ChevronRight className="shrink-0 text-slate-400" />
      </Link>

      {syncConfigured && (
        <Link
          to="/bestenliste"
          className="card flex items-center gap-4 py-4 transition hover:border-accent-300 hover:shadow-md md:col-span-2 dark:hover:border-accent-700"
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-50 text-accent-700 dark:bg-accent-950 dark:text-accent-300">
            <Trophy size={24} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Bestenliste</span>
            <span className="block text-sm text-slate-600 dark:text-slate-300">
              Wochenliga mit Freunden – wer sammelt diese Woche die meisten Punkte?
            </span>
          </span>
          <ChevronRight className="shrink-0 text-slate-400" />
        </Link>
      )}
    </div>
  )
}

/** Millionär with questions from all subjects (the subjects keep their own Millionär too). */
function MixedMillionaireCard({ subjects }: { subjects: number }) {
  const best = useLiveQuery(() => getBestScore(ALL_SUBJECTS_ID, 'millionaire'), [], null)
  return (
    <section className="mt-8" aria-label="Millionär mit allen Fächern">
      <Link
        to="/millionaer"
        className="group block overflow-hidden rounded-2xl p-5 text-white shadow-md transition show-bg active:scale-[0.99]"
      >
        <span className="flex items-center gap-2 text-xl font-bold">
          <Trophy size={22} className="text-show-gold" /> Millionär – alle Fächer
        </span>
        <span className="mt-1 block text-indigo-100">
          15 Fragen quer durch alle {subjects} Fächer, gleichmäßig gemischt – mit steigender Schwierigkeit, drei Jokern
          und zwei Sicherheitsstufen.
        </span>
        {best !== null && (
          <span className="mt-2 block text-sm text-indigo-200">
            Bester Gewinn mit allen Fächern: {formatEuro(best)}
          </span>
        )}
        <span className="mt-4 inline-flex min-h-12 items-center rounded-full bg-show-gold px-6 font-bold text-slate-950 transition group-hover:brightness-110">
          Spiel starten
        </span>
      </Link>
    </section>
  )
}

function SubjectCard({
  data: s,
  states,
  today,
  examDate,
}: {
  data: SubjectData
  states: Map<string, LeitnerState> | undefined
  today: string
  examDate: string | null
}) {
  const countdown = examCountdown(examDate, today)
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
          {countdown ? (
            <CountdownTag text={countdown.text} days={countdown.days} />
          ) : (
            <ExamTag examThisTerm={s.subject.examThisTerm} />
          )}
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

/** "Prüfung in 12 Tagen" – red in the last week */
export function CountdownTag({ text, days }: { text: string; days: number }) {
  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        days <= 7
          ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200'
          : 'bg-accent-50 text-accent-700 dark:bg-accent-950 dark:text-accent-200'
      }`}
      data-testid="countdown"
    >
      {text}
    </span>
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
