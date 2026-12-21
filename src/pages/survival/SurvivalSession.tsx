import { useEffect, useReducer, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { AnswerFeedback } from '../../components/AnswerFeedback.tsx'
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx'
import { MathText } from '../../components/MathText.tsx'
import { QuestionImage } from '../../components/QuestionImage.tsx'
import { QuestionList } from '../../components/QuestionList.tsx'
import { QuestionReview } from '../../components/QuestionReview.tsx'
import { Cross, Shield } from '../../components/icons.tsx'
import { SessionShell } from '../../components/SessionShell.tsx'
import { newId } from '../../db/db.ts'
import { getKonto, recordRoundAnswer, updateRoundDetails, type SurvivalDetails } from '../../db/repo.ts'
import { celebrate } from '../../lib/confetti.ts'
import { pluralize } from '../../lib/format.ts'
import { formatEuro } from '../../lib/numbers.ts'
import { pickSurvivalQuestion } from '../../lib/survival.ts'
import type { Question, Subject } from '../../lib/schema.ts'
import { playSound } from '../../lib/sound.ts'
import { McChoices, NumericEntry } from '../learn/LearnAnswers.tsx'
import {
  currentLevel,
  initSurvival,
  lastEntry,
  runLength,
  survivalReducer,
  toItem,
  type SurvivalState,
} from './survivalState.ts'

interface SurvivalSessionProps {
  subject: Subject
  pool: Question[]
  chapters: string[]
  /** best run of this subject before this one */
  bestBefore: number
  onRestart: () => void
}

export function SurvivalSession({ subject, pool, chapters, bestBefore, onRestart }: SurvivalSessionProps) {
  const [state, dispatch] = useReducer(survivalReducer, pool, (p) => {
    const first = pickSurvivalQuestion(p, new Set(), 0)
    return initSurvival(first ? toItem(first) : null)
  })
  const [roundId] = useState(newId)
  const [confirmQuit, setConfirmQuit] = useState(false)
  const [saveError, setSaveError] = useState(false)
  const [konto, setKonto] = useState<number | null>(null)
  const pending = useRef<Promise<unknown>>(Promise.resolve())
  const answeredRef = useRef<string | null>(null)
  const feedbackRef = useRef<HTMLDivElement>(null)
  const finishedRef = useRef(false)
  const navigate = useNavigate()

  const entry = lastEntry(state)
  const run = runLength(state)

  useEffect(() => {
    if (state.phase === 'feedback') feedbackRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    if (state.phase === 'answering') window.scrollTo({ top: 0 })
  }, [state.phase, state.current])

  // store how the run ended (a wrong answer is stored with the answer itself)
  useEffect(() => {
    if (state.phase !== 'finished' || finishedRef.current) return
    finishedRef.current = true
    const outcome = state.outcome
    pending.current = pending.current
      .then(() =>
        state.log.length > 0 && outcome !== 'wrong'
          ? updateRoundDetails<SurvivalDetails>(roundId, (d) => ({ ...d, outcome }))
          : undefined,
      )
      .then(() => getKonto())
      .then(setKonto, (e: unknown) => {
        console.error(e)
        setSaveError(true)
      })
  }, [state.phase, state.outcome, state.log.length, roundId])

  const answer = (given: number) => {
    if (state.phase !== 'answering' || !state.current) return
    const q = state.current.question
    if (answeredRef.current === q.id) return
    answeredRef.current = q.id
    dispatch({ type: 'answer', given })
    const after = survivalReducer(state, { type: 'answer', given })
    const last = after.log.at(-1)
    if (!last) return
    const correct = last.correct
    playSound(correct ? 'right' : 'wrong')
    pending.current = pending.current
      .then(() =>
        recordRoundAnswer<SurvivalDetails>({
          roundId,
          mode: 'survival',
          questionId: q.id,
          subjectId: subject.id,
          correct,
          points: last.points,
          initial: { chapters, answered: 0, correct: 0, outcome: null },
          update: (d) => ({
            ...d,
            answered: d.answered + 1,
            correct: d.correct + (correct ? 1 : 0),
            outcome: correct ? null : 'wrong',
          }),
        }),
      )
      .catch((e: unknown) => {
        console.error(e)
        setSaveError(true)
      })
  }

  const next = () => {
    const used = new Set(state.log.map((l) => l.questionId))
    const q = pickSurvivalQuestion(pool, used, run)
    dispatch({ type: 'next', item: q ? toItem(q) : null })
  }

  if (state.phase === 'finished') {
    return (
      <SurvivalSummary
        subject={subject}
        pool={pool}
        state={state}
        bestBefore={bestBefore}
        konto={konto}
        saveError={saveError}
        onRestart={onRestart}
      />
    )
  }

  const item = state.current
  if (!item) return null
  const q = item.question
  const record = Math.max(bestBefore, run)

  return (
    <SessionShell subjectId={subject.id}>
      <main className="safe-page mx-auto flex max-w-4xl flex-col gap-5">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            aria-label="Beenden"
            title="Beenden"
            className="grid size-11 shrink-0 place-items-center rounded-full glass transition hover:bg-white/25"
            onClick={() => (state.log.length === 0 ? navigate(`/fach/${subject.id}`) : setConfirmQuit(true))}
          >
            <Cross size={20} />
          </button>
          <p className="rounded-full glass px-3.5 py-1.5 text-[13px] font-semibold">Rekord: {record}</p>
        </div>

        <section className="card flex items-center justify-between gap-4" aria-label="Deine Serie">
          <div>
            <p className="flex items-center gap-2 text-sm font-medium text-zinc-400">
              <Shield size={18} /> Survival
            </p>
            <p>
              <span className="text-3xl font-extrabold tabular-nums" data-testid="survival-run">
                {run}
              </span>{' '}
              <span className=" text-zinc-300">richtig in Folge</span>
            </p>
          </div>
          <div className="text-right">
            <p className="text-sm font-medium text-zinc-400">Stufe</p>
            <p className="flex gap-1" aria-label={`Schwierigkeitsstufe ${currentLevel(state)} von 5`}>
              {[1, 2, 3, 4, 5].map((l) => (
                <span
                  key={l}
                  className={`h-3 w-5 rounded-full ${l <= currentLevel(state) ? ' bg-accent-400' : ' bg-zinc-700'}`}
                />
              ))}
            </p>
          </div>
        </section>

        <section
          key={`q-${q.id}`}
          data-question-id={q.id}
          className="animate-fade-up space-y-4 py-2 text-center md:py-4"
        >
          <div className="flex flex-wrap items-center justify-center gap-2 text-[13px] text-zinc-400">
            <span>{q.chapter}</span>
            <span aria-hidden="true">·</span>
            <span>Schwierigkeit {q.difficulty}/5</span>
          </div>
          <p className="mx-auto max-w-3xl text-2xl leading-snug font-bold text-balance md:text-[32px]">
            <MathText text={q.question} />
          </p>
          {q.image && <QuestionImage path={q.image} />}
        </section>

        {q.type === 'mc' ? (
          <McChoices key={`a-${q.id}`} question={q} order={item.order} entry={entry} onAnswer={answer} />
        ) : (
          <NumericEntry key={`a-${q.id}`} question={q} entry={entry} onAnswer={answer} />
        )}

        {entry && (
          <AnswerFeedback
            ref={feedbackRef}
            question={q}
            correct={entry.correct}
            points={entry.points}
            note={
              entry.correct
                ? `Serie: ${pluralize(run, 'richtige Antwort', 'richtige Antworten')}${run > bestBefore && bestBefore > 0 ? ' – neuer Rekord!' : ''}`
                : `Die Serie endet bei ${pluralize(run, 'richtigen Antwort', 'richtigen Antworten')}.`
            }
            nextLabel={entry.correct ? 'Nächste Frage' : 'Zur Auswertung'}
            onNext={next}
          />
        )}

        <ConfirmDialog
          open={confirmQuit}
          title="Survival beenden?"
          confirmLabel="Beenden"
          cancelLabel="Weiterspielen"
          onCancel={() => setConfirmQuit(false)}
          onConfirm={() => {
            setConfirmQuit(false)
            dispatch({ type: 'quit' })
          }}
        >
          Deine Serie von {pluralize(run, 'richtigen Antwort', 'richtigen Antworten')} wird gewertet.
        </ConfirmDialog>
      </main>
    </SessionShell>
  )
}

function SurvivalSummary({
  subject,
  pool,
  state,
  bestBefore,
  konto,
  saveError,
  onRestart,
}: {
  subject: Subject
  pool: Question[]
  state: SurvivalState
  bestBefore: number
  konto: number | null
  saveError: boolean
  onRestart: () => void
}) {
  const run = runLength(state)
  const points = state.log.reduce((s, l) => s + l.points, 0)
  const byId = new Map(pool.map((q) => [q.id, q]))
  const wrong = state.outcome === 'wrong' ? state.log.at(-1) : undefined
  const wrongQuestion = wrong ? byId.get(wrong.questionId) : undefined
  const newRecord = run > bestBefore && run > 0
  useEffect(() => {
    if (!newRecord) return
    playSound('win')
    celebrate()
  }, [newRecord])
  const title =
    state.outcome === 'exhausted'
      ? state.log.length === 0
        ? 'Keine Fragen in dieser Auswahl'
        : 'Alle Fragen geschafft!'
      : state.outcome === 'quit'
        ? 'Survival beendet'
        : 'Erwischt!'

  return (
    <main className="safe-page mx-auto max-w-3xl">
      <section className="card animate-pop text-center">
        <Shield size={40} className="mx-auto text-accent-400" />
        <h1 className="mt-2 text-2xl font-extrabold sm:text-3xl">{title}</h1>
        <p className="mt-1 text-zinc-300">{subject.name}</p>
        <p className="mt-5 text-sm font-medium text-zinc-400">Deine Serie</p>
        <p className="text-5xl font-extrabold tabular-nums" data-testid="survival-result">
          {run}
        </p>
        <p className="mt-1 text-zinc-300">
          {newRecord ? (
            <strong className=" text-emerald-300">Neuer Rekord! 🎉</strong>
          ) : (
            `Rekord in diesem Fach: ${Math.max(bestBefore, run)}`
          )}
        </p>
        <p className="mt-3 text-sm text-zinc-300" aria-live="polite">
          {saveError
            ? 'Achtung: Nicht alles konnte gespeichert werden.'
            : konto !== null && state.log.length > 0
              ? `+${formatEuro(points)} · Kontostand ${formatEuro(konto)}`
              : ''}
        </p>
      </section>

      {wrong && wrongQuestion && (
        <section className="mt-6">
          <h2 className="mb-3 text-lg font-bold">Hier war Schluss</h2>
          <article className="card">
            <QuestionReview question={wrongQuestion} given={wrong.given} correct={false} />
          </article>
        </section>
      )}

      {state.log.length > 1 && (
        <section className="mt-6">
          <h2 className="mb-3 text-lg font-bold">Alle Fragen dieser Runde</h2>
          <QuestionList
            entries={state.log.flatMap((l, i) => {
              const q = byId.get(l.questionId)
              return q
                ? [
                    {
                      key: l.questionId,
                      question: q,
                      label: `Frage ${i + 1} · ${q.chapter} · Schwierigkeit ${q.difficulty}/5`,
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
        {pool.length > 0 && (
          <button type="button" className="btn-primary" onClick={onRestart} disabled={konto === null && !saveError}>
            Nochmal
          </button>
        )}
        <Link to={`/fach/${subject.id}`} className="btn-secondary">
          Zur Fachübersicht
        </Link>
        <Link to="/" className="btn-secondary">
          Übersicht
        </Link>
      </div>
    </main>
  )
}
