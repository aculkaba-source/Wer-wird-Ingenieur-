import { useEffect, useReducer, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx'
import { MathText } from '../../components/MathText.tsx'
import { ProgressBar } from '../../components/Progress.tsx'
import { QuestionImage } from '../../components/QuestionImage.tsx'
import { AnswerText } from '../../components/QuestionReview.tsx'
import { ChevronLeft } from '../../components/icons.tsx'
import { recordAnswer, saveResult } from '../../db/repo.ts'
import { pointsFor } from '../../lib/learn.ts'
import { applyAnswer, boxLabel, describeDue, type LeitnerState } from '../../lib/leitner.ts'
import { formatEuro } from '../../lib/numbers.ts'
import type { Subject } from '../../lib/schema.ts'
import { McChoices, NumericEntry } from './LearnAnswers.tsx'
import {
  currentEntry,
  isCorrectAnswer,
  learnReducer,
  initLearn,
  mainLog,
  reshuffle,
  wrongItems,
  type LearnItem,
} from './learnState.ts'
import { LearnSummary, type LearnDetails } from './LearnSummary.tsx'

interface LearnSessionProps {
  subject: Subject
  items: LearnItem[]
  chapters: string[]
  /** learning day the session belongs to */
  today: string
}

export function LearnSession({ subject, items, chapters, today }: LearnSessionProps) {
  const [state, dispatch] = useReducer(learnReducer, items, initLearn)
  const [confirmEnd, setConfirmEnd] = useState(false)
  const [saveError, setSaveError] = useState(false)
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

  // store the round once it is over (the answers themselves are already stored one by one)
  useEffect(() => {
    if (state.phase !== 'finished' || savedRef.current) return
    savedRef.current = true
    const main = mainLog(state)
    if (main.length === 0) return
    const details: LearnDetails = {
      chapters,
      planned: state.items.length,
      answered: main.length,
      correct: main.filter((l) => l.correct).length,
      repeated: state.log.filter((l) => l.round === 'repeat').length,
      repeatedCorrect: state.log.filter((l) => l.round === 'repeat' && l.correct).length,
    }
    const score = main.reduce((sum, l) => sum + l.points, 0)
    saveResult({ mode: 'learn', subjectId: subject.id, score, details }).catch((e: unknown) => {
      console.error(e)
      setSaveError(true)
    })
  }, [state, chapters, subject.id])

  const answer = (given: number) => {
    if (state.phase !== 'answering') return
    // guard against a double tap before React has re-rendered
    const key = `${state.round}-${state.index}`
    if (answeredRef.current === key) return
    answeredRef.current = key
    dispatch({ type: 'answer', given })
    if (repeat) return
    const q = item.question
    const correct = isCorrectAnswer(q, given)
    recordAnswer({
      questionId: q.id,
      subjectId: subject.id,
      correct,
      points: correct ? pointsFor(q) : 0,
      introduced: item.start.box === 0,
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
    return <LearnSummary subject={subject} state={state} saveError={saveError} />
  }

  if (state.phase === 'intermission') {
    const wrong = wrongItems(state)
    return (
      <main className="safe-page mx-auto max-w-2xl">
        <section className="card mt-6 animate-pop text-center">
          <h1 className="text-2xl font-bold">Noch eine Wiederholung</h1>
          <p className="mt-2 text-slate-600 dark:text-slate-300">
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
    )
  }

  const q = item.question
  const total = state.queue.length
  const done = state.index + (state.phase === 'feedback' ? 1 : 0)
  const isLast = state.index === total - 1

  return (
    <main className="safe-page mx-auto flex max-w-3xl flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          className="link-back"
          onClick={() => (state.log.length === 0 ? navigate(`/fach/${subject.id}`) : setConfirmEnd(true))}
        >
          <ChevronLeft size={18} /> Beenden
        </button>
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400" aria-live="polite">
          {repeat && (
            <span className="mr-2 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900 dark:bg-amber-900/60 dark:text-amber-100">
              Wiederholung
            </span>
          )}
          Frage {state.index + 1} von {total}
        </p>
      </div>
      <ProgressBar value={done / total} label="Fortschritt in dieser Runde" />

      <section
        key={`question-${state.round}-${q.id}`}
        data-question-id={q.id}
        className="card animate-fade-up space-y-4"
      >
        <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
          <span>{q.chapter}</span>
          <span aria-hidden="true">·</span>
          <span>Schwierigkeit {q.difficulty}/5</span>
          {!repeat && <BoxTag state={item.start} />}
        </div>
        <p className="text-xl leading-snug font-medium sm:text-2xl">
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
        <p className="text-center text-sm text-slate-500 dark:text-slate-400">Tippe die richtige Antwort an.</p>
      )}

      {entry && (
        <div
          ref={feedbackRef}
          role="status"
          className={`card animate-pop space-y-3 border-l-4 ${
            entry.correct ? 'border-l-emerald-500' : 'border-l-red-500'
          }`}
        >
          <p
            className={`flex flex-wrap items-baseline gap-x-3 text-2xl font-bold ${
              entry.correct ? 'text-emerald-700 dark:text-emerald-300' : 'text-red-700 dark:text-red-300'
            }`}
          >
            {entry.correct ? 'Richtig!' : 'Leider falsch.'}
            {entry.points > 0 && (
              <span className="text-base font-semibold text-slate-600 dark:text-slate-300">
                +{formatEuro(entry.points)}
              </span>
            )}
          </p>
          {!entry.correct && (
            <p>
              Richtig wäre: <AnswerText question={q} value={q.type === 'mc' ? q.correct : q.solution} />
            </p>
          )}
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {repeat
              ? 'Wiederholung – zählt nicht für den Karteikasten.'
              : describeMove(item.start, applyAnswer(item.start, entry.correct ? 'correct' : 'wrong', today), today)}
          </p>
          <div className="rounded-xl bg-slate-50 p-3 leading-relaxed text-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
            <MathText text={q.explanation} />
            {q.source && <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Quelle: {q.source}</p>}
          </div>
          <div className="flex justify-end pt-1">
            <button
              type="button"
              autoFocus
              className="btn-primary w-full sm:w-auto"
              onClick={() => dispatch({ type: 'next' })}
            >
              {isLast ? (repeat || wrongItems(state).length === 0 ? 'Zur Auswertung' : 'Weiter') : 'Nächste Frage'}
            </button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmEnd}
        title="Lernrunde beenden?"
        confirmLabel="Beenden"
        cancelLabel="Weiterlernen"
        onCancel={() => setConfirmEnd(false)}
        onConfirm={() => {
          setConfirmEnd(false)
          dispatch({ type: 'finish' })
        }}
      >
        Deine bisherigen Antworten sind schon gespeichert. Die übrigen Fragen bleiben fällig.
      </ConfirmDialog>
    </main>
  )
}

function BoxTag({ state }: { state: LeitnerState }) {
  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        state.box === 0
          ? 'bg-accent-50 text-accent-700 dark:bg-accent-950 dark:text-accent-200'
          : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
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
