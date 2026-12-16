import { useState, type FormEvent } from 'react'
import { MathText } from '../../components/MathText.tsx'
import { formatNumber, numberInputEcho, parseNumberInput } from '../../lib/numbers.ts'
import type { McQuestion, NumericQuestion } from '../../lib/schema.ts'
import { LETTERS, type GameState, type PlayedQuestion } from './gameState.ts'

type AnswerState = 'idle' | 'selected' | 'locked' | 'right' | 'wrong' | 'removed' | 'dimmed'

function mcAnswerState(state: GameState, answerIndex: number, q: McQuestion): AnswerState {
  const { phase, selection, removed } = state
  if (removed.includes(answerIndex)) return 'removed'
  if (phase === 'answering') return selection === answerIndex ? 'selected' : 'idle'
  if (phase === 'locked') return selection === answerIndex ? 'locked' : 'idle'
  if (answerIndex === q.correct) return 'right'
  if (answerIndex === selection) return 'wrong'
  return 'dimmed'
}

interface McAnswersProps {
  state: GameState
  item: PlayedQuestion & { question: McQuestion }
  onSelect: (answerIndex: number) => void
}

export function McAnswers({ state, item, onSelect }: McAnswersProps) {
  const q = item.question
  const missed = state.phase === 'revealed' && state.selection !== q.correct
  return (
    <div className="grid gap-3 md:grid-cols-2" role="radiogroup" aria-label="Antworten">
      {item.order.map((answerIndex, pos) => {
        const st = mcAnswerState(state, answerIndex, q)
        const removed = st === 'removed'
        // flex + flex-1: the fill covers the whole frame even when the neighbouring answer makes the row taller
        return (
          <button
            key={answerIndex}
            type="button"
            role="radio"
            aria-checked={state.selection === answerIndex}
            aria-label={removed ? `${LETTERS[pos]}: entfernt` : undefined}
            disabled={state.phase !== 'answering' || removed}
            onClick={() => onSelect(answerIndex)}
            data-state={st}
            data-answer-index={answerIndex}
            className={`answer hex-frame flex w-full text-left transition-[filter,opacity] duration-300 ${
              st === 'locked' ? 'animate-lock-pulse' : st === 'wrong' ? 'animate-shake' : ''
            } ${st === 'right' && missed ? 'animate-blink' : ''} ${state.phase === 'answering' && !removed ? 'hover:brightness-125' : ''}`}
          >
            <span className="hex-fill flex min-h-14 flex-1 items-center gap-3 px-7 py-3 text-lg leading-snug sm:min-h-16">
              <span
                className={`font-bold ${st === 'idle' || st === 'selected' || st === 'dimmed' ? 'text-show-gold' : ''}`}
              >
                {LETTERS[pos]}:
              </span>
              <span className={removed ? 'invisible' : ''}>
                <MathText text={q.answers[answerIndex]} />
              </span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

interface NumericAnswerProps {
  state: GameState
  item: PlayedQuestion & { question: NumericQuestion }
  onLock: (value: number) => void
}

export function NumericAnswer({ state, item, onLock }: NumericAnswerProps) {
  const q = item.question
  const [input, setInput] = useState('')
  const [error, setError] = useState<string | null>(null)
  const answering = state.phase === 'answering'
  const last = state.log.at(-1)
  const revealedCorrect = state.phase === 'revealed' ? last?.correct : undefined
  const frameState: AnswerState =
    state.phase === 'locked'
      ? 'locked'
      : revealedCorrect === true
        ? 'right'
        : revealedCorrect === false
          ? 'wrong'
          : input.trim()
            ? 'selected'
            : 'idle'

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!answering) return
    const value = parseNumberInput(input)
    if (value === null) {
      setError('Bitte gib eine Zahl ein, z. B. 12,5 oder 1.250,5 (ohne Einheit).')
      return
    }
    setError(null)
    onLock(value)
  }

  const toggleSign = () => {
    setInput((v) => (v.trim().startsWith('-') ? v.trim().slice(1) : `-${v.trim()}`))
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3" id="numeric-answer">
      <label htmlFor="numeric-input" className="text-sm font-medium text-indigo-200">
        Deine Lösung
      </label>
      <div className="flex items-stretch gap-2">
        <button
          type="button"
          onClick={toggleSign}
          disabled={!answering}
          className="joker h-auto min-w-14 shrink-0 text-xl"
          aria-label="Vorzeichen wechseln"
          title="Vorzeichen wechseln (+/−)"
        >
          ±
        </button>
        <div
          data-state={frameState}
          className={`answer hex-frame flex-1 ${
            frameState === 'locked' ? 'animate-lock-pulse' : frameState === 'wrong' ? 'animate-shake' : ''
          }`}
        >
          <div className="hex-fill flex min-h-16 items-center gap-3 px-7">
            <input
              id="numeric-input"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="done"
              value={input}
              onChange={(e) => {
                setInput(e.target.value)
                setError(null)
              }}
              readOnly={!answering}
              placeholder="z. B. 12,5"
              aria-invalid={error !== null}
              aria-describedby={error ? 'numeric-error' : undefined}
              className="w-full min-w-0 bg-transparent text-2xl font-semibold tabular-nums outline-none placeholder:text-white/35"
            />
            {q.unit && (
              <span className="shrink-0 text-xl font-semibold">
                <MathText text={q.unit} />
              </span>
            )}
          </div>
        </div>
      </div>
      {answering && !error && numberInputEcho(input) && (
        <p className="text-sm text-indigo-200" aria-live="polite">
          Erkannt als <strong>{numberInputEcho(input)}</strong>
        </p>
      )}
      {error && (
        <p id="numeric-error" role="alert" className="text-sm font-medium text-red-300">
          {error}
        </p>
      )}
      {state.phase === 'revealed' && last && (
        <p className="text-indigo-100">
          Deine Antwort: <strong>{formatNumber(last.given)}</strong>
          {q.unit ? ' ' : ''}
          {q.unit && <MathText text={q.unit} />}
        </p>
      )}
    </form>
  )
}
