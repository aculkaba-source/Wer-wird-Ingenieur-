import { useEffect, useReducer, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx'
import { MathText } from '../../components/MathText.tsx'
import { ProgressBar } from '../../components/Progress.tsx'
import { QuestionImage } from '../../components/QuestionImage.tsx'
import { ChevronLeft, ChevronRight, Clock } from '../../components/icons.tsx'
import { saveGame, type SaveGameResult } from '../../db/repo.ts'
import { formatClock } from '../../lib/exam.ts'
import { numberInputEcho } from '../../lib/numbers.ts'
import { pluralize } from '../../lib/format.ts'
import type { McQuestion, NumericQuestion, Subject } from '../../lib/schema.ts'
import { LETTERS } from '../millionaire/gameState.ts'
import {
  answeredCount,
  evaluateExam,
  examReducer,
  serializeExam,
  storageKey,
  type ExamDetails,
  type ExamState,
} from './examState.ts'
import { ExamSummary } from './ExamSummary.tsx'

interface ExamSessionProps {
  initial: ExamState
  subject: Subject
  gradeScale: readonly number[] | undefined
  onRestart: () => void
}

const store = (key: string, value: string | null) => {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    // private mode or full storage: the exam just cannot be resumed after closing the app
  }
}

export function ExamSession({ initial, subject, gradeScale, onRestart }: ExamSessionProps) {
  const [state, dispatch] = useReducer(examReducer, initial)
  const [now, setNow] = useState(() => Date.now())
  const [confirm, setConfirm] = useState<'submit' | 'abort' | null>(null)
  const [saved, setSaved] = useState<SaveGameResult | null>(null)
  const [saveError, setSaveError] = useState(false)
  const savedRef = useRef(false)
  const navigate = useNavigate()
  const key = storageKey(subject.id)

  // keep the running exam, so it can be continued after the app was closed
  useEffect(() => {
    if (!state.finished) store(key, serializeExam(state))
  }, [state, key])

  // the clock: computed from the deadline, so it stays right while the app is in the background
  useEffect(() => {
    if (state.finished) return
    const tick = () => {
      const t = Date.now()
      setNow(t)
      if (t >= state.deadline) dispatch({ type: 'finish', at: t, timedOut: true })
    }
    tick()
    const timer = setInterval(tick, 500)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [state.finished, state.deadline])

  // grade and save once, when the exam is handed in or the time is up
  useEffect(() => {
    if (!state.finished || savedRef.current) return
    savedRef.current = true
    store(key, null)
    const outcome = evaluateExam(state, gradeScale)
    const details: ExamDetails = {
      chapters: state.chapters,
      count: state.items.length,
      minutesPerQuestion: state.minutesPerQuestion,
      answered: outcome.score.answered,
      correct: outcome.score.correct,
      percent: outcome.score.percent,
      grade: outcome.score.grade,
      timedOut: state.finished.timedOut,
      durationMs: outcome.durationMs,
      answers: outcome.entries,
    }
    saveGame({
      mode: 'exam',
      subjectId: subject.id,
      score: outcome.points,
      details,
      // unanswered questions leave the card box as it is
      answers: outcome.entries
        .filter((e) => e.given !== null)
        .map((e) => ({ questionId: e.questionId, subjectId: subject.id, correct: e.correct })),
    }).then(setSaved, (e: unknown) => {
      console.error(e)
      setSaveError(true)
    })
  }, [state, gradeScale, subject.id, key])

  // keyboard on desktop: A–D / 1–4 select, arrow keys move between the questions
  const item = state.items[state.index]
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (state.finished || confirm || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.target instanceof HTMLInputElement) return
      if (e.key === 'ArrowRight') dispatch({ type: 'go', index: state.index + 1 })
      if (e.key === 'ArrowLeft') dispatch({ type: 'go', index: state.index - 1 })
      if (item.question.type !== 'mc') return
      const k = e.key.toLowerCase()
      const pos = k.length === 1 && 'abcd'.includes(k) ? 'abcd'.indexOf(k) : '1234'.indexOf(e.key)
      if (pos >= 0) dispatch({ type: 'select', answer: item.order[pos] })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [state.finished, state.index, item, confirm])

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [state.index])

  if (state.finished) {
    return (
      <ExamSummary
        subject={subject}
        state={state}
        gradeScale={gradeScale}
        saved={saved}
        saveError={saveError}
        onRestart={onRestart}
      />
    )
  }

  const q = item.question
  const total = state.items.length
  const answered = answeredCount(state)
  const open = total - answered
  const remaining = state.deadline - now
  const clockTone =
    remaining < 60_000
      ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200'
      : remaining < 5 * 60_000
        ? 'bg-amber-100 text-amber-900 dark:bg-amber-900/60 dark:text-amber-100'
        : 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100'

  return (
    <main className="safe-page mx-auto flex max-w-3xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" className="link-back" onClick={() => setConfirm('abort')}>
          <ChevronLeft size={18} /> Abbrechen
        </button>
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-lg font-bold tabular-nums ${clockTone}`}
            role="timer"
            aria-label={`Verbleibende Zeit ${formatClock(remaining)}`}
          >
            <Clock size={18} /> {formatClock(remaining)}
          </span>
          <button type="button" className="btn-primary min-h-10 px-4" onClick={() => setConfirm('submit')}>
            Abgeben
          </button>
        </div>
      </div>

      <div>
        <p className="mb-1.5 flex justify-between text-sm font-medium text-slate-500 dark:text-slate-400">
          <span>
            Frage {state.index + 1} von {total}
          </span>
          <span>{answered} beantwortet</span>
        </p>
        <ProgressBar value={answered / total} label="Beantwortete Fragen" />
      </div>

      <section key={`q-${q.id}`} data-question-id={q.id} className="card animate-fade-up space-y-4">
        <p className="text-sm text-slate-500 dark:text-slate-400">{q.chapter}</p>
        <p className="text-xl leading-snug font-medium sm:text-2xl">
          <MathText text={q.question} />
        </p>
        {q.image && <QuestionImage path={q.image} />}
      </section>

      {q.type === 'mc' ? (
        <ExamChoices
          question={q}
          order={item.order}
          selected={state.given[state.index]}
          onSelect={(answer) => dispatch({ type: 'select', answer })}
        />
      ) : (
        <ExamNumber
          key={`n-${q.id}`}
          question={q}
          text={state.inputs[state.index]}
          valid={state.given[state.index] !== null}
          onChange={(text) => dispatch({ type: 'input', text })}
          onNext={() => dispatch({ type: 'go', index: state.index + 1 })}
        />
      )}

      <div className="flex gap-3">
        <button
          type="button"
          className="btn-secondary flex-1 sm:flex-none"
          disabled={state.index === 0}
          onClick={() => dispatch({ type: 'go', index: state.index - 1 })}
        >
          <ChevronLeft size={18} /> Zurück
        </button>
        {state.index < total - 1 ? (
          <button
            type="button"
            className="btn-primary flex-1 sm:ml-auto sm:flex-none"
            onClick={() => dispatch({ type: 'go', index: state.index + 1 })}
          >
            Weiter <ChevronRight size={18} />
          </button>
        ) : (
          <button
            type="button"
            className="btn-primary flex-1 sm:ml-auto sm:flex-none"
            onClick={() => setConfirm('submit')}
          >
            Abgeben
          </button>
        )}
      </div>

      <nav className="card" aria-label="Alle Fragen">
        <p className="mb-3 text-sm font-semibold text-slate-500 dark:text-slate-400">Übersicht</p>
        <ol className="flex flex-wrap gap-2">
          {state.items.map((it, i) => {
            const done = state.given[i] !== null
            const current = i === state.index
            return (
              <li key={it.question.id}>
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'go', index: i })}
                  aria-current={current ? 'step' : undefined}
                  aria-label={`Frage ${i + 1}${done ? ', beantwortet' : ', offen'}`}
                  className={`grid size-11 place-items-center rounded-xl border-2 text-sm font-bold tabular-nums transition ${
                    done
                      ? 'border-accent-600 bg-accent-600 text-white dark:border-accent-500 dark:bg-accent-500'
                      : 'border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                  } ${current ? 'ring-2 ring-accent-400 ring-offset-2 dark:ring-offset-slate-900' : ''}`}
                >
                  {i + 1}
                </button>
              </li>
            )
          })}
        </ol>
      </nav>

      <ConfirmDialog
        open={confirm === 'submit'}
        title="Prüfung abgeben?"
        confirmLabel="Abgeben"
        cancelLabel="Weiter bearbeiten"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null)
          dispatch({ type: 'finish', at: Date.now(), timedOut: false })
        }}
      >
        {open > 0
          ? `${pluralize(open, 'Frage ist', 'Fragen sind')} noch nicht beantwortet und ${open === 1 ? 'zählt' : 'zählen'} als falsch.`
          : 'Du hast alle Fragen beantwortet.'}
      </ConfirmDialog>
      <ConfirmDialog
        open={confirm === 'abort'}
        title="Prüfung abbrechen?"
        confirmLabel="Abbrechen"
        cancelLabel="Weiter bearbeiten"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          store(key, null)
          navigate(`/fach/${subject.id}`)
        }}
      >
        Die Prüfung wird nicht gewertet und der Karteikasten bleibt, wie er ist.
      </ConfirmDialog>
    </main>
  )
}

function ExamChoices({
  question: q,
  order,
  selected,
  onSelect,
}: {
  question: McQuestion
  order: number[]
  selected: number | null
  onSelect: (answer: number) => void
}) {
  return (
    <div className="grid gap-3 md:grid-cols-2" role="group" aria-label="Antworten">
      {order.map((answerIndex, pos) => {
        const active = selected === answerIndex
        return (
          <button
            key={answerIndex}
            type="button"
            aria-pressed={active}
            data-answer-index={answerIndex}
            onClick={() => onSelect(answerIndex)}
            className={`flex min-h-14 w-full items-center gap-3 rounded-xl border-2 px-4 py-3 text-left text-lg leading-snug transition select-none active:scale-[0.99] ${
              active
                ? 'border-accent-600 bg-accent-50 text-accent-950 dark:border-accent-400 dark:bg-accent-950 dark:text-accent-50'
                : 'border-slate-200 bg-white hover:border-accent-400 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-accent-500'
            }`}
          >
            <span
              className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold ${
                active
                  ? 'bg-accent-600 text-white'
                  : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              {LETTERS[pos]}
            </span>
            <MathText text={q.answers[answerIndex]} />
          </button>
        )
      })}
    </div>
  )
}

function ExamNumber({
  question: q,
  text,
  valid,
  onChange,
  onNext,
}: {
  question: NumericQuestion
  text: string
  valid: boolean
  onChange: (text: string) => void
  onNext: () => void
}) {
  const invalid = text.trim() !== '' && !valid
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!invalid) onNext()
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <label htmlFor="exam-input" className="text-sm font-medium text-slate-600 dark:text-slate-300">
        Deine Lösung
      </label>
      <div className="flex items-stretch gap-2">
        <button
          type="button"
          onClick={() => onChange(text.trim().startsWith('-') ? text.trim().slice(1) : `-${text.trim()}`)}
          className="btn-secondary min-w-14 shrink-0 px-0 text-xl"
          aria-label="Vorzeichen wechseln"
          title="Vorzeichen wechseln (+/−)"
        >
          ±
        </button>
        <div
          className={`flex min-h-14 flex-1 items-center gap-3 rounded-xl border-2 bg-white px-4 transition focus-within:border-accent-500 dark:bg-slate-900 ${
            invalid ? 'border-red-500 dark:border-red-400' : 'border-slate-300 dark:border-slate-700'
          }`}
        >
          <input
            id="exam-input"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="next"
            value={text}
            onChange={(e) => onChange(e.target.value)}
            placeholder="z. B. 12,5"
            aria-invalid={invalid}
            aria-describedby={invalid ? 'exam-error' : undefined}
            className="w-full min-w-0 bg-transparent text-2xl font-semibold tabular-nums outline-none placeholder:text-slate-400"
          />
          {q.unit && (
            <span className="shrink-0 text-xl font-semibold text-slate-600 dark:text-slate-300">
              <MathText text={q.unit} />
            </span>
          )}
        </div>
      </div>
      {invalid ? (
        <p id="exam-error" role="alert" className="text-sm font-medium text-red-600 dark:text-red-400">
          Das ist keine gültige Zahl und würde nicht gewertet. Bitte nur die Zahl eingeben, z. B. 12,5.
        </p>
      ) : (
        <p className="text-sm text-slate-500 dark:text-slate-400" aria-live="polite">
          {numberInputEcho(text) ? (
            <>
              Erkannt als <strong>{numberInputEcho(text)}</strong>. Wird beim Abgeben gewertet.
            </>
          ) : (
            'Wird beim Abgeben gewertet.'
          )}
        </p>
      )}
    </form>
  )
}
