import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import type { ReactNode } from 'react'
import { Alert, Check, ChevronLeft, Exam, Play, Shield, Target, Trophy } from '../components/icons.tsx'
import { BoxCounts, ProgressBar } from '../components/Progress.tsx'
import { SubjectArt } from '../components/SubjectArt.tsx'
import { useSubject } from '../data/useAppData.ts'
import { useLeitnerStates, useNewAllowance, useToday } from '../data/useProgress.ts'
import { useSettings } from '../data/useSettings.ts'
import { getBestScore, getProgress, getSurvivalBest } from '../db/repo.ts'
import { chaptersFromSearch, chaptersToSearch, filterByChapters } from '../lib/chapters.ts'
import { examDurationMs, examSizeOptions } from '../lib/exam.ts'
import { percentOf, pluralize } from '../lib/format.ts'
import { planLearnSession, type LearnPlan } from '../lib/learn.ts'
import { describeDue, summarizeProgress, type LeitnerState } from '../lib/leitner.ts'
import { MAX_STAGES, prizeForStage } from '../lib/millionaire.ts'
import { examCountdown, examDateOf } from '../lib/motivation.ts'
import { formatEuro, formatNumber } from '../lib/numbers.ts'
import type { Question } from '../lib/schema.ts'
import { subjectColor } from '../lib/subjectTheme.ts'
import { selectWeakQuestions, WEAKNESS_MAX } from '../lib/weakness.ts'
import { NotFoundPage } from './NotFoundPage.tsx'

export function SubjectPage() {
  const { subjectId } = useParams()
  const subject = useSubject(subjectId)
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [selected, setSelected] = useState<string[]>(() =>
    subject ? chaptersFromSearch(searchParams, subject.chapters) : [],
  )
  const best = useLiveQuery(() => (subjectId ? getBestScore(subjectId, 'millionaire') : null), [subjectId], null)
  const survivalBest = useLiveQuery(() => (subjectId ? getSurvivalBest(subjectId) : 0), [subjectId], 0)
  const progressRows = useLiveQuery(() => getProgress(subjectId ?? ''), [subjectId])
  const settings = useSettings()
  const today = useToday()
  const states = useLeitnerStates(subjectId)
  const newAllowance = useNewAllowance(subjectId ?? '', today)

  if (!subject) return <NotFoundPage />

  const { chapters, questions } = subject
  const id = subject.subject.id
  const color = subjectColor(id)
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
  const learnCount = plan ? plan.due.length + plan.fresh.length : 0
  const weakCount = progressRows
    ? selectWeakQuestions(pool, new Map(progressRows.map((r) => [r.questionId, r])), WEAKNESS_MAX, () => 0).length
    : null
  const countdown = examCountdown(examDateOf(subject.subject, settings?.examDates ?? {}), today)
  const exam = countdown ? countdown.text : subject.subject.examThisTerm ? 'Prüfung dieses Semester' : 'Prüfung später'
  const examSizes = examSizeOptions(pool.length)
  const minutes = settings?.examMinutesPerQuestion ?? 2
  const search = chaptersToSearch(selected)
  const go = (mode: string) => navigate(`/fach/${id}/${mode}${search}`)

  const toggle = (chapter: string) => {
    setSelected((prev) => {
      const next = prev.includes(chapter) ? prev.filter((c) => c !== chapter) : [...prev, chapter]
      return next.length === chapters.length ? [] : next
    })
  }

  return (
    <main className="pb-[max(2.5rem,env(safe-area-inset-bottom))]">
      <header
        className="relative overflow-hidden"
        style={{ background: `linear-gradient(180deg, ${color} 0%, ${color} 40%, #0a0a0c 100%)` }}
      >
        <SubjectArt
          subjectId={id}
          strokeWidth={2.5}
          className="pointer-events-none absolute top-[calc(env(safe-area-inset-top)+3.75rem)] left-1/2 w-[min(88%,24rem)] -translate-x-1/2 md:w-[min(70%,30rem)] lg:top-[calc(env(safe-area-inset-top)+2rem)] lg:right-[var(--page-pad)] lg:left-auto lg:w-[46%] lg:max-w-[36rem] lg:translate-x-0"
        />
        <div className="page-x relative pt-[max(1rem,env(safe-area-inset-top))]">
          <Link
            to="/"
            aria-label="Zurück zur Übersicht"
            title="Zurück zur Übersicht"
            className="grid size-11 place-items-center rounded-full glass transition hover:bg-white/25"
          >
            <ChevronLeft size={22} />
          </Link>
          <div className="flex max-w-lg flex-col gap-2.5 pt-[12.25rem] pb-8 md:pt-[17.5rem] lg:pt-24 lg:pb-12">
            <p
              className={`text-[13px] font-bold tracking-[0.12em] uppercase ${
                countdown && countdown.days <= 7 ? 'text-red-200' : 'text-white/80'
              }`}
              data-testid={countdown ? 'countdown' : undefined}
            >
              Fach · {exam}
            </p>
            <h1 className="text-[44px] leading-none font-extrabold tracking-tight md:text-6xl">
              {subject.subject.name}
            </h1>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[15px] text-white/85 md:text-base">
              {questions.length > 0
                ? `${pluralize(questions.length, 'Frage', 'Fragen')} · ${pluralize(chapters.length, 'Kapitel', 'Kapitel')}`
                : 'Noch keine Fragen'}
              {progress && questions.length > 0 && (
                <span className="rounded-full glass px-2.5 py-0.5 text-[13px] font-semibold text-white">
                  {progress.mastered} von {progress.total} gemeistert
                </span>
              )}
            </p>
            {plan && (
              <p className="text-[15px] leading-relaxed text-zinc-200 md:text-base" aria-live="polite">
                <LearnStatus
                  plan={plan}
                  limit={newAllowance?.limit ?? null}
                  nextDue={progress?.nextDue ?? null}
                  today={today}
                />
              </p>
            )}
            {questions.length > 0 && (
              <div className="mt-3 flex flex-col gap-3 sm:flex-row">
                <button type="button" className="btn-primary" disabled={learnCount === 0} onClick={() => go('lernen')}>
                  <Play size={16} />
                  {plan && plan.due.length > 0 ? `${plan.due.length} fällige lernen` : 'Lernen'}
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={pool.length === 0}
                  onClick={() => go('millionaer')}
                >
                  <Trophy size={18} className="text-gold" /> Millionär
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {errors > 0 && (
        <div className="page-x mt-2">
          <Link
            to="/fragen-check"
            className="flex items-center gap-2 rounded-2xl bg-red-950 px-4 py-3 text-sm font-medium text-red-200"
          >
            <Alert size={18} className="shrink-0" /> {pluralize(errors, 'Problem', 'Probleme')} in der Fragendatei –
            fehlerhafte Fragen werden übersprungen. Zum Fragen-Check
          </Link>
        </div>
      )}

      {questions.length === 0 ? (
        <section className="page-x mt-6">
          <p className="card text-zinc-300">
            Lege die Fragen in <code className="font-mono text-sm">public/data/questions/{id}.json</code> ab. Wie das
            geht, steht in der README.
          </p>
        </section>
      ) : (
        <>
          {chapters.length > 1 && (
            <section aria-labelledby="chapters-title" className="mt-6">
              <div className="page-x flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h2 id="chapters-title" className="text-[22px] font-bold tracking-tight md:text-2xl">
                  Kapitel
                </h2>
                <p className="text-sm text-zinc-400" aria-live="polite">
                  {selected.length === 0
                    ? `Alle Kapitel · ${pluralize(pool.length, 'Frage', 'Fragen')}`
                    : `${selected.length} von ${chapters.length} Kapiteln · ${pluralize(pool.length, 'Frage', 'Fragen')}`}
                  {selected.length > 0 && (
                    <button
                      type="button"
                      className="ml-3 min-h-11 font-semibold text-accent-300"
                      onClick={() => setSelected([])}
                    >
                      Alle wählen
                    </button>
                  )}
                </p>
              </div>
              <p className="page-x mt-1 text-sm text-zinc-400">
                Tippe Kapitel an, um nur sie zu üben – das gilt für alle Spielarten.
              </p>
              <ul className="shelf">
                {chapters.map((chapter, i) => (
                  <li key={chapter} className="snap-start">
                    <ChapterTile
                      number={i + 1}
                      name={chapter}
                      questions={questions.filter((q) => q.chapter === chapter)}
                      states={states}
                      today={today}
                      color={color}
                      active={selected.includes(chapter)}
                      dimmed={selected.length > 0 && !selected.includes(chapter)}
                      onClick={() => toggle(chapter)}
                    />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {progress && (
            <section aria-labelledby="box-title" className="page-x mt-6">
              <div className="card">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 id="box-title" className="text-lg font-bold">
                    Dein Karteikasten
                  </h2>
                  <span className="text-sm text-zinc-400">
                    Fortschritt{' '}
                    <strong className="text-xl text-white tabular-nums">{percentOf(progress.weighted)}</strong>
                  </span>
                </div>
                <div className="mt-4">
                  <BoxCounts summary={progress} />
                </div>
              </div>
            </section>
          )}

          <section aria-labelledby="modes-title" className="page-x mt-8">
            <h2 id="modes-title" className="mb-3 text-[22px] font-bold tracking-tight md:mb-4 md:text-2xl">
              Spielarten
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 md:gap-5 lg:grid-cols-4">
              <ModeCard
                icon={<Trophy size={22} />}
                tint="bg-amber-400/15 text-gold"
                title="Millionär"
                text={
                  stages === MAX_STAGES
                    ? '15 Fragen mit steigender Schwierigkeit, drei Joker und zwei Sicherheitsstufen.'
                    : `Kurzes Spiel: ${pluralize(stages, 'Frage', 'Fragen')} in der Auswahl – höchstens ${formatEuro(prizeForStage(stages))}.`
                }
                info={best !== null ? `Rekord in diesem Fach: ${formatEuro(best)}` : 'Noch kein Rekord'}
                action="Spiel starten"
                disabled={pool.length === 0}
                onStart={() => go('millionaer')}
              />
              <ModeCard
                icon={<Exam size={22} />}
                tint="bg-accent-500/20 text-accent-300"
                title="Prüfungssimulation"
                text="10, 20 oder 30 Fragen mit Zeitlimit. Kein Feedback bis zum Schluss, dann Note und Lösungen."
                info={
                  examSizes.length > 0
                    ? `${formatNumber(minutes)} min pro Frage · z. B. ${examSizes.at(-1)} Fragen in ${formatNumber(examDurationMs(examSizes.at(-1) ?? 0, minutes) / 60_000)} min`
                    : null
                }
                action="Prüfung vorbereiten"
                disabled={pool.length === 0}
                onStart={() => go('pruefung')}
              />
              <ModeCard
                icon={<Shield size={22} />}
                tint="bg-emerald-400/15 text-emerald-300"
                title="Survival"
                text="Zufällige Fragen, langsam schwerer – bis zum ersten Fehler."
                info={survivalBest > 0 ? `Dein Rekord: ${survivalBest} in Folge` : 'Noch kein Rekord'}
                action="Survival starten"
                disabled={pool.length === 0}
                onStart={() => go('survival')}
              />
              <ModeCard
                icon={<Target size={22} />}
                tint="bg-rose-400/15 text-rose-300"
                title="Schwächen-Training"
                text="Bis zu 20 Fragen aus Fach 1–2 und mit der höchsten Fehlerquote."
                info={
                  weakCount === null
                    ? null
                    : weakCount > 0
                      ? `${pluralize(weakCount, 'Frage', 'Fragen')} zum Üben`
                      : progressRows?.length
                        ? 'Gerade keine Schwächen – super!'
                        : 'Verfügbar, sobald du ein paar Fragen beantwortet hast'
                }
                action="Training starten"
                disabled={!weakCount}
                onStart={() => go('schwaechen')}
              />
            </div>
          </section>
        </>
      )}
    </main>
  )
}

/** What the Lernmodus has for today in the current chapter selection. */
function LearnStatus({
  plan,
  limit,
  nextDue,
  today,
}: {
  plan: LearnPlan
  limit: number | null
  nextDue: string | null
  today: string
}) {
  const due = plan.due.length
  const fresh = plan.fresh.length
  const limitReached = fresh === 0 && plan.freshAvailable > 0
  if (due + fresh === 0) {
    return (
      <>
        Für heute ist in dieser Auswahl alles erledigt.
        {nextDue && ` Die nächsten Fragen sind ${describeDue(nextDue, today)} dran.`}
        {limitReached && limit !== null && ` Das Tageslimit von ${limit} neuen Fragen ist erreicht.`}
      </>
    )
  }
  const parts = [
    due > 0 && `${due} ${due === 1 ? 'Frage ist' : 'Fragen sind'} fällig`,
    fresh > 0 && `${fresh} ${fresh === 1 ? 'neue Frage kommt' : 'neue Fragen kommen'} dazu`,
  ].filter(Boolean)
  return (
    <>
      Heute im Lernmodus: {parts.join(', ')}.
      {limitReached && limit !== null && ` Tageslimit von ${limit} neuen Fragen erreicht.`}
    </>
  )
}

/** A chapter like an episode of a series: number, progress, and tapping selects it for practice. */
function ChapterTile({
  number,
  name,
  questions,
  states,
  today,
  color,
  active,
  dimmed,
  onClick,
}: {
  number: number
  name: string
  questions: Question[]
  states: Map<string, LeitnerState> | undefined
  today: string
  color: string
  active: boolean
  dimmed: boolean
  onClick: () => void
}) {
  const progress = states
    ? summarizeProgress(
        questions.map((q) => q.id),
        states,
        today,
      )
    : null
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`group flex w-44 flex-col gap-2 text-left outline-none md:w-52 ${dimmed ? 'opacity-55' : ''} transition-opacity`}
    >
      <span
        className={`relative block aspect-[16/10] overflow-hidden rounded-[18px] transition duration-300 group-hover:scale-[1.04] group-focus-visible:scale-[1.04] group-focus-visible:ring-4 group-focus-visible:ring-white/70 group-active:scale-[0.98] ${
          active ? 'ring-4 ring-white' : ''
        }`}
        style={{ background: color }}
      >
        <span className="absolute bottom-6 left-3.5 text-5xl leading-none font-extrabold tabular-nums">{number}</span>
        {active && (
          <span className="absolute top-2.5 left-2.5 grid size-7 place-items-center rounded-full bg-white text-black">
            <Check size={16} strokeWidth={3} />
          </span>
        )}
        {progress && (
          <>
            <span className="absolute top-2.5 right-2.5 rounded-full bg-black/40 px-2 py-0.5 text-xs font-semibold backdrop-blur-md">
              {percentOf(progress.weighted)}
            </span>
            <span className="absolute inset-x-3 bottom-3">
              <ProgressBar value={progress.weighted} label={`Fortschritt ${name}`} tone="light" />
            </span>
          </>
        )}
      </span>
      <span className="px-1">
        <span className="line-clamp-2 text-[15px] leading-snug font-semibold">{name}</span>
        <span className="text-[13px] text-zinc-400">
          {pluralize(questions.length, 'Frage', 'Fragen')}
          {progress && progress.mastered > 0 && ` · ${progress.mastered} gemeistert`}
        </span>
      </span>
    </button>
  )
}

function ModeCard({
  icon,
  tint,
  title,
  text,
  info,
  action,
  disabled,
  onStart,
}: {
  icon: ReactNode
  /** background and text colour of the icon circle */
  tint: string
  title: string
  text: string
  info: string | null
  action: string
  disabled: boolean
  onStart: () => void
}) {
  return (
    <div className="card flex flex-col">
      <span className={`grid size-11 place-items-center rounded-full ${tint}`}>{icon}</span>
      <p className="mt-3 text-lg font-bold">{title}</p>
      <p className="mt-1 flex-1 text-sm leading-relaxed text-zinc-400">{text}</p>
      {info && <p className="mt-3 text-sm font-medium text-zinc-200">{info}</p>}
      <button type="button" className="btn-secondary mt-4" disabled={disabled} onClick={onStart}>
        {action}
      </button>
    </div>
  )
}
