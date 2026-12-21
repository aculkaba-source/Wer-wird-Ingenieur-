import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router'
import { AppNav } from '../components/AppNav.tsx'
import { CountUp } from '../components/CountUp.tsx'
import { Alert, ChevronRight, ClipboardCheck, Logo, Play, Trophy } from '../components/icons.tsx'
import { InstallHint } from '../components/InstallHint.tsx'
import { ProgressBar } from '../components/Progress.tsx'
import { MillionaireArt, SubjectArt } from '../components/SubjectArt.tsx'
import { SyncBadge } from '../components/SyncBadge.tsx'
import type { SubjectData } from '../data/loader.ts'
import { useAppData } from '../data/useAppData.ts'
import { useMotivation, type Motivation } from '../data/useMotivation.ts'
import { useLeitnerStates, useToday } from '../data/useProgress.ts'
import { useSettings } from '../data/useSettings.ts'
import type { GameResult } from '../db/db.ts'
import { getBestScore, getRecentResults } from '../db/repo.ts'
import { formatGrade } from '../lib/exam.ts'
import { formatDateTime, pluralize } from '../lib/format.ts'
import { summarizeProgress, type LeitnerState } from '../lib/leitner.ts'
import { ALL_SUBJECTS_ID, ALL_SUBJECTS_NAME } from '../lib/millionaire.ts'
import { examCountdown, examDateOf, formatGoal, STREAK_MIN_ANSWERS } from '../lib/motivation.ts'
import { formatEuro } from '../lib/numbers.ts'
import { subjectColor } from '../lib/subjectTheme.ts'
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
    <>
      <AppNav current="home" />
      <main className="pb-[calc(6.5rem+env(safe-area-inset-bottom))] md:pb-[max(2.5rem,env(safe-area-inset-bottom))]">
        {playable >= 2 ? <MillionaireHero subjects={playable} /> : <PlainHeader />}

        <div className="page-x">
          <InstallHint />
        </div>

        <section id="faecher" aria-labelledby="subjects-title" className="mt-4 scroll-mt-24">
          <h2 id="subjects-title" className="page-x text-[22px] font-bold tracking-tight md:text-2xl">
            Deine Fächer
          </h2>
          {data.subjects.length > 0 ? (
            <ul className="shelf">
              {data.subjects.map((s) => (
                <li key={s.subject.id} className="snap-start">
                  <SubjectTile
                    data={s}
                    states={states}
                    today={today}
                    examDate={examDateOf(s.subject, settings?.examDates ?? {})}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <p className="page-x mt-3 text-zinc-300">
              Noch keine Fächer. Trage sie in <code>public/data/subjects.json</code> ein.
            </p>
          )}
        </section>

        {motivation && <Standing motivation={motivation} />}

        {recent.length > 0 && (
          <section aria-labelledby="recent-title" className="page-x mt-10">
            <h2 id="recent-title" className="mb-3 text-[22px] font-bold tracking-tight md:text-2xl">
              Letzte Runden
            </h2>
            <ul className="card divide-y divide-zinc-800 p-0">
              {recent.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">
                      {subjectName(r.subjectId)} · {MODE_NAMES[r.mode] ?? r.mode}
                    </p>
                    <p className="text-sm text-zinc-400">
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

        <footer className="page-x mt-10 flex flex-wrap justify-center gap-3">
          <Link to="/fragen-check" className="btn-secondary">
            <ClipboardCheck size={18} />
            Fragen-Check
            {errorCount > 0 && (
              <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">{errorCount}</span>
            )}
          </Link>
        </footer>
      </main>
    </>
  )
}

/** The big stage at the top: the Millionär with questions from all subjects (each subject keeps its own too). */
function MillionaireHero({ subjects }: { subjects: number }) {
  const best = useLiveQuery(() => getBestScore(ALL_SUBJECTS_ID, 'millionaire'), [], null)
  return (
    <section
      aria-labelledby="hero-title"
      className="relative overflow-hidden"
      style={{ background: subjectColor(ALL_SUBJECTS_ID) }}
    >
      <MillionaireArt className="pointer-events-none absolute top-[calc(env(safe-area-inset-top)+3.5rem)] left-1/2 w-[min(92%,26rem)] -translate-x-1/2 md:top-6 md:right-0 md:left-auto md:w-[56%] md:max-w-[40rem] md:translate-x-0" />
      <div
        aria-hidden="true"
        className="absolute inset-0 hidden bg-linear-to-r from-[#0b1233] from-30% to-transparent to-65% md:block"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-3/5 bg-linear-to-b from-transparent to-zinc-950 to-75% md:h-32 md:to-100%"
      />
      <div className="absolute top-[max(1rem,env(safe-area-inset-top))] right-[var(--page-pad)] md:hidden">
        <SyncBadge compact />
      </div>

      <div className="page-x relative pt-[calc(env(safe-area-inset-top)+15.5rem)] pb-8 md:pt-[calc(env(safe-area-inset-top)+10rem)] md:pb-14">
        <div className="flex max-w-xl flex-col gap-2.5 md:gap-3">
          <p className="text-[13px] font-bold tracking-[0.12em] text-gold md:text-sm">MILLIONÄR</p>
          <h1 id="hero-title" className="text-[40px] leading-none font-extrabold tracking-tight md:text-[52px]">
            Alle Fächer
          </h1>
          <p className="text-[15px] leading-relaxed text-zinc-300 md:text-lg">
            15 Fragen quer durch alle {subjects} Fächer – mit drei Jokern und zwei Sicherheitsstufen.
            {best !== null && ` Dein Rekord: ${formatEuro(best)}`}
          </p>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row">
            <Link to="/millionaer" className="btn-primary">
              <Play size={16} /> Spiel starten
            </Link>
            <a href="#faecher" className="btn-secondary hidden sm:inline-flex">
              Nur ein Fach
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}

/** Header while fewer than two subjects have questions (no mixed Millionär yet). */
function PlainHeader() {
  return (
    <header className="page-x flex items-center justify-between gap-3 pt-[max(1.25rem,env(safe-area-inset-top))] pb-2 md:pt-[calc(env(safe-area-inset-top)+5.75rem)]">
      <div className="flex items-center gap-3">
        <Logo size={44} />
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Wer wird Ingenieur?</h1>
          <p className="text-sm text-zinc-400">Spielerisch lernen fürs Maschinenbaustudium</p>
        </div>
      </div>
      <div className="md:hidden">
        <SyncBadge compact />
      </div>
    </header>
  )
}

/** A subject as a picture tile, like a film on the Apple TV: drawing, due questions and progress. */
function SubjectTile({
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
  const progress =
    states && count > 0
      ? summarizeProgress(
          s.questions.map((q) => q.id),
          states,
          today,
        )
      : null
  const exam = countdown ? countdown.text : s.subject.examThisTerm ? 'Prüfung dieses Semester' : 'Prüfung später'
  return (
    <Link to={`/fach/${s.subject.id}`} className="group flex w-60 flex-col gap-2.5 outline-none md:w-68">
      <span
        className={`relative block aspect-video overflow-hidden rounded-[18px] transition duration-300 group-hover:scale-[1.04] group-hover:shadow-2xl group-hover:shadow-black/60 group-focus-visible:scale-[1.04] group-focus-visible:ring-4 group-focus-visible:ring-white group-active:scale-[0.98] md:rounded-[22px] ${
          count === 0 ? 'opacity-60' : ''
        }`}
        style={{ background: subjectColor(s.subject.id) }}
      >
        <SubjectArt subjectId={s.subject.id} className="absolute inset-0 size-full p-3 pb-5" />
        {progress && progress.due > 0 && (
          <span className="absolute top-2.5 right-2.5 rounded-full bg-black/40 px-2.5 py-1 text-xs font-semibold backdrop-blur-md md:text-[13px]">
            {progress.due} fällig
          </span>
        )}
        {progress && (
          <span className="absolute inset-x-3 bottom-3">
            <ProgressBar value={progress.weighted} label={`Fortschritt ${s.subject.name}`} tone="light" />
          </span>
        )}
      </span>
      <span className="flex flex-col px-1">
        <span className="text-base font-semibold md:text-[17px]">{s.subject.name}</span>
        <span className="text-[13px] text-zinc-400 md:text-sm">
          {progress ? `${progress.mastered} von ${count} gemeistert` : 'Noch keine Fragen'}
        </span>
        <span
          className={`text-[13px] md:text-sm ${countdown && countdown.days <= 7 ? 'font-semibold text-red-300' : 'text-zinc-400'}`}
          data-testid={countdown ? 'countdown' : undefined}
        >
          {exam}
        </span>
        {errors > 0 && (
          <span className="mt-0.5 flex items-center gap-1 text-[13px] font-medium text-red-300">
            <Alert size={14} /> {pluralize(errors, 'Fehler', 'Fehler')} in der Fragendatei
          </span>
        )}
      </span>
    </Link>
  )
}

/** Account, streak, badges and leaderboard at a glance. */
function Standing({ motivation: m }: { motivation: Motivation }) {
  const latest = m.badges
    .filter((b) => b.earned)
    .sort((a, b) => (b.earnedAt ?? '').localeCompare(a.earnedAt ?? ''))
    .slice(0, 5)
  return (
    <section aria-labelledby="standing-title" className="page-x mt-8">
      <h2 id="standing-title" className="mb-3 text-[22px] font-bold tracking-tight md:mb-4 md:text-2xl">
        Dein Stand
      </h2>
      <div className="grid grid-cols-2 gap-3 md:gap-5 lg:grid-cols-4">
        <section className="card col-span-2 flex flex-col gap-1 lg:col-span-1" aria-label="Konto">
          <p className="text-sm font-semibold text-accent-300">Konto</p>
          <p className="text-[28px] leading-tight font-bold tracking-tight tabular-nums" data-testid="konto">
            <CountUp value={m.konto} memoryKey="konto" format={formatEuro} />
          </p>
          <ProgressBar value={m.konto / m.goal} label={`Fortschritt zum Ziel ${formatEuro(m.goal)}`} className="mt-2" />
          <p className="mt-1 text-sm text-zinc-400">
            {m.goal === 1_000_000 ? 'Weg zur Million' : `Ziel ${formatGoal(m.goal)}`}: noch{' '}
            {formatEuro(m.goal - m.konto)}
          </p>
        </section>

        <section className="card flex flex-col gap-1" aria-label="Streak">
          <p className="text-sm font-semibold text-orange-300">Streak</p>
          <p className="text-[28px] leading-tight font-bold tracking-tight tabular-nums" data-testid="streak">
            {pluralize(m.streak.current, 'Tag', 'Tage')}
          </p>
          {m.streak.todayDone ? (
            <p className="mt-1 text-sm text-zinc-400">Heute geschafft – weiter so!</p>
          ) : (
            <>
              <ProgressBar value={m.streak.today / STREAK_MIN_ANSWERS} label="Fragen heute" className="mt-2" />
              <p className="mt-1 text-sm text-zinc-400">
                Heute {m.streak.today} von {STREAK_MIN_ANSWERS} Fragen
              </p>
            </>
          )}
        </section>

        <Link
          to="/abzeichen"
          className="card flex flex-col gap-1 transition hover:bg-zinc-800"
          aria-label={`Abzeichen: ${m.earnedCount} von ${m.badges.length} erreicht`}
        >
          <p className="flex items-center justify-between text-sm font-semibold text-violet-300">
            Abzeichen <ChevronRight size={18} className="text-zinc-500" />
          </p>
          <p className="text-[28px] leading-tight font-bold tracking-tight tabular-nums">
            {m.earnedCount} <span className="text-base font-medium text-zinc-400">von {m.badges.length}</span>
          </p>
          <p className="mt-1 line-clamp-2 text-sm text-zinc-400">
            {latest.length > 0 ? (
              <span aria-hidden="true" className="text-lg">
                {latest.map((b) => b.icon).join(' ')}
              </span>
            ) : (
              'Spiel deine erste Runde'
            )}
          </p>
        </Link>

        {syncConfigured && (
          <Link
            to="/bestenliste"
            className="card col-span-2 flex flex-col gap-1 transition hover:bg-zinc-800 lg:col-span-1"
          >
            <p className="flex items-center justify-between text-sm font-semibold text-gold">
              Bestenliste <ChevronRight size={18} className="text-zinc-500" />
            </p>
            <p className="flex items-center gap-2 text-[22px] leading-tight font-bold tracking-tight">
              <Trophy size={22} className="text-gold" /> Wochenliga
            </p>
            <p className="mt-1 text-sm text-zinc-400">Wer sammelt diese Woche die meisten Punkte?</p>
          </Link>
        )}
      </div>
    </section>
  )
}
