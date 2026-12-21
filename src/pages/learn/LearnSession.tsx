import { useEffect, useReducer, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx'
import { MathText } from '../../components/MathText.tsx'
import { ProgressBar } from '../../components/Progress.tsx'
import { QuestionImage } from '../../components/QuestionImage.tsx'
import { AnswerFeedback } from '../../components/AnswerFeedback.tsx'
import { Cross } from '../../components/icons.tsx'
import { SessionShell } from '../../components/SessionShell.tsx'
import { newId } from '../../db/db.ts'
import { finishLearnRound, recordAnswer } from '../../db/repo.ts'
import { playSound } from '../../lib/sound.ts'
import { pointsFor } from '../../lib/learn.ts'
import { applyAnswer, boxLabel, describeDue, type LeitnerState } from '../../lib/leitner.ts'
import type { Subject } from '../../lib/schema.ts'
import { McChoices, NumericEntry } from './LearnAnswers.tsx'
import {
  currentEntry,
  isCorrectAnswer,
  learnReducer,
  initLearn,
  mainLog,
  reshuffle,
  ROUND_NAMES,
  wrongItems,
  type LearnItem,
  type LearnKind,
} from './learnState.ts'
import { LearnSummary } from './LearnSummary.tsx'

interface LearnSessionProps {
  subject: Subject
  items: LearnItem[]
  chapters: string[]
  /** learning day the session belongs to */
  today: string
  /** default: learn */
  kind?: LearnKind
}

export function LearnSession({ subject, items, chapters, today, kind = 'learn' }: LearnSessionProps) {
  const [state, dispatch] = useReducer(learnReducer, items, initLearn)
  const [confirmEnd, setConfirmEnd] = useState(false)
  const [saveError, setSaveError] = useState(false)
  /** id of this round's result, which grows answer by answer */
  const [roundId] = useState(newId)
  const navigate = useNavigate()
  const answeredRef = useRef<string | null>(null)
  const savedRef = useRef(false)
  const feedbackRef = useRef<HTMLDivElement>(null)

  const item = state.queue[state.index]
  const entry = currentEntry(state)
  const repeat = state.round === 'repeat'

  // show the explanation after answering, start each new question at the top
  useEffect(() => {
    if (state.phase === 'feedback') feedbackRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [state.phase])
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [state.index, state.round])

  // the answers are stored one by one; at the end only the repetition is added to the result
  useEffect(() => {
    if (state.phase !== 'finished' || savedRef.current) return
    savedRef.current = true
    const repeat = state.log.filter((l) => l.round === 'repeat')
    if (mainLog(state).length === 0 || repeat.length === 0) return
    finishLearnRound(roundId, repeat.length, repeat.filter((l) => l.correct).length).catch((e: unknown) => {
      console.error(e)
      setSaveError(true)
    })
  }, [state, roundId])

  const answer = (given: number) => {
    if (state.phase !== 'answering') return
    // guard against a double tap before React has re-rendered
    const key = `${state.round}-${state.index}`
    if (answeredRef.current === key) return
    answeredRef.current = key
    dispatch({ type: 'answer', given })
    const q = item.question
    const correct = isCorrectAnswer(q, given)
    playSound(correct ? 'right' : 'wrong')
    if (repeat) return
    recordAnswer({
      roundId,
      mode: kind,
      chapters,
      planned: state.items.length,
      questionId: q.id,
      subjectId: subject.id,
      correct,
      points: correct ? pointsFor(q) : 0,
      introduced: kind === 'learn' && item.start.box === 0,
    }).catch((e: unknown) => {
      console.error(e)
      setSaveError(true)
    })
  }

  const answerRef = useRef(answer)
  useEffect(() => {
    answerRef.current = answer
  })

  // keyboard on desktop: A–D / 1–4 answer a multiple-choice question
  useEffect(() => {
    if (state.phase !== 'answering' || item?.question.type !== 'mc') return
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey || confirmEnd) return
      const key = e.key.toLowerCase()
      const pos = 'abcd'.includes(key) && key.length === 1 ? 'abcd'.indexOf(key) : '1234'.indexOf(e.key)
      if (pos >= 0) answerRef.current(item.order[pos])
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [state.phase, item, confirmEnd])

  if (state.phase === 'finished') {
    return <LearnSummary subject={subject} state={state} saveError={saveError} kind={kind} />
  }

  if (state.phase === 'intermission') {
    const wrong = wrongItems(state)
    return (
      <SessionShell subjectId={subject.id}>
        <main className="safe-page mx-auto max-w-2xl">
          <section className="card mt-6 animate-pop text-center">
            <h1 className="text-2xl font-bold">Noch eine Wiederholung</h1>
            <p className="mt-2 text-zinc-300">
              {wrong.length === 1
                ? 'Eine Frage hattest du falsch. Sie kommt jetzt noch einmal dran.'
                : `${wrong.length} Fragen hattest du falsch. Sie kommen jetzt noch einmal dran.`}{' '}
              Das zählt nicht mehr für den Karteikasten – es geht nur ums Einprägen.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
              <button
                type="button"
                autoFocus
                className="btn-primary"
                onClick={() => dispatch({ type: 'startRepeat', items: reshuffle(wrong) })}
              >
                Wiederholung starten
              </button>
              <button type="button" className="btn-secondary" onClick={() => dispatch({ type: 'finish' })}>
                Überspringen
              </button>
            </div>
          </section>
        </main>
      </SessionShell>
    )
  }

  const q = item.question
  const total = state.queue.length
  const done = state.index + (state.phase === 'feedback' ? 1 : 0)
  const isLast = state.index === total - 1

  return (
    <SessionShell subjectId={subject.id}>
      <main className="safe-page mx-auto flex max-w-4xl flex-col gap-5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Beenden"
            title="Beenden"
            className="grid size-11 shrink-0 place-items-center rounded-full glass transition hover:bg-white/25"
            onClick={() => (state.log.length === 0 ? navigate(`/fach/${subject.id}`) : setConfirmEnd(true))}
          >
            <Cross size={20} />
          </button>
          <span className="hidden max-w-60 truncate rounded-full glass px-3.5 py-1.5 text-[13px] font-semibold sm:block">
            {subject.name}
          </span>
          <ProgressBar value={done / total} label="Fortschritt in dieser Runde" className="min-w-0 flex-1" />
          <p className="shrink-0 text-sm font-semibold text-zinc-300 tabular-nums" aria-live="polite">
            {repeat && (
              <span className="mr-2 rounded-full bg-amber-400/20 px-2.5 py-0.5 text-xs font-semibold text-amber-100">
                Wiederholung
              </span>
            )}
            Frage {state.index + 1} von {total}
          </p>
        </div>

        <section
          key={`question-${state.round}-${q.id}`}
          data-question-id={q.id}
          className="animate-fade-up space-y-4 py-2 text-center md:py-6"
        >
          <div className="flex flex-wrap items-center justify-center gap-2 text-[13px] text-zinc-400">
            <span>{q.chapter}</span>
            <span aria-hidden="true">·</span>
            <span>Schwierigkeit {q.difficulty}/5</span>
            {!repeat && <BoxTag state={item.start} />}
          </div>
          <p className="mx-auto max-w-3xl text-2xl leading-snug font-bold text-balance md:text-[32px]">
            <MathText text={q.question} />
          </p>
          {q.image && <QuestionImage path={q.image} />}
        </section>

        {q.type === 'mc' ? (
          <McChoices
            key={`answers-${state.round}-${q.id}`}
            question={q}
            order={item.order}
            entry={entry}
            onAnswer={answer}
          />
        ) : (
          <NumericEntry key={`answers-${state.round}-${q.id}`} question={q} entry={entry} onAnswer={answer} />
        )}

        {state.phase === 'answering' && q.type === 'mc' && (
          <p className="text-center text-sm text-zinc-400">Tippe die richtige Antwort an.</p>
        )}

        {entry && (
          <AnswerFeedback
            ref={feedbackRef}
            question={q}
            correct={entry.correct}
            points={entry.points}
            note={
              repeat
                ? 'Wiederholung – zählt nicht für den Karteikasten.'
                : describeMove(item.start, applyAnswer(item.start, entry.correct ? 'correct' : 'wrong', today), today)
            }
            nextLabel={
              isLast ? (repeat || wrongItems(state).length === 0 ? 'Zur Auswertung' : 'Weiter') : 'Nächste Frage'
            }
            onNext={() => dispatch({ type: 'next' })}
          />
        )}

        <ConfirmDialog
          open={confirmEnd}
          title={`${ROUND_NAMES[kind]} beenden?`}
          confirmLabel="Beenden"
          cancelLabel="Weiterlernen"
          onCancel={() => setConfirmEnd(false)}
          onConfirm={() => {
            setConfirmEnd(false)
            dispatch({ type: 'finish' })
          }}
        >
          Deine bisherigen Antworten sind schon gespeichert.
          {kind === 'learn' && ' Die übrigen Fragen bleiben fällig.'}
        </ConfirmDialog>
      </main>
    </SessionShell>
  )
}

function BoxTag({ state }: { state: LeitnerState }) {
  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        state.box === 0 ? 'bg-accent-500/25 text-accent-100' : 'bg-white/10 text-zinc-200'
      }`}
    >
      {boxLabel(state.box)}
    </span>
  )
}

/** "Fach 2 → Fach 3 · wieder dran in 4 Tagen" */
function describeMove(before: LeitnerState, after: LeitnerState, today: string): string {
  const due = after.dueDate ? ` · wieder dran ${describeDue(after.dueDate, today)}` : ''
  if (before.box === after.box) return `Bleibt in ${boxLabel(after.box)}${due}`
  return `${boxLabel(before.box)} → ${boxLabel(after.box)}${due}`
}
