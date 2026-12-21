import { useState, type FormEvent } from 'react'
import { MathText } from '../../components/MathText.tsx'
import { formatNumber, numberInputEcho, parseNumberInput } from '../../lib/numbers.ts'
import type { McQuestion, NumericQuestion } from '../../lib/schema.ts'
import { LETTERS } from '../millionaire/gameState.ts'

/** The answer once given: what was entered and whether it was right. */
export interface GivenAnswer {
  given: number
  correct: boolean
}

type ChoiceState = 'idle' | 'right' | 'wrong' | 'dimmed'

/** glass tiles; the tile under the pointer turns white like the focus on the Apple TV */
const CHOICE_STYLES: Record<ChoiceState, string> = {
  idle: 'glass hover:border-white hover:bg-white hover:text-black focus-visible:bg-white focus-visible:text-black',
  right: 'border border-emerald-400/80 bg-emerald-500/20 text-white',
  wrong: 'border border-red-400/80 bg-red-500/20 text-white',
  dimmed: 'glass opacity-55',
}

const LETTER_STYLES: Record<ChoiceState, string> = {
  idle: 'bg-white/15 text-white group-hover:bg-black group-hover:text-white group-focus-visible:bg-black',
  right: 'bg-emerald-500 text-white',
  wrong: 'bg-red-500 text-white',
  dimmed: 'bg-white/10 text-zinc-300',
}

interface McChoicesProps {
  question: McQuestion
  order: number[]
  /** the answer of this question once given */
  entry: GivenAnswer | undefined
  onAnswer: (answerIndex: number) => void
}

/** Multiple choice in the clean look: tapping an answer evaluates it right away. */
export function McChoices({ question: q, order, entry, onAnswer }: McChoicesProps) {
  const answered = entry !== undefined
  return (
    <div className="grid gap-3 md:grid-cols-2" role="group" aria-label="Antworten">
      {order.map((answerIndex, pos) => {
        const st: ChoiceState = !answered
          ? 'idle'
          : answerIndex === q.correct
            ? 'right'
            : answerIndex === entry.given
              ? 'wrong'
              : 'dimmed'
        return (
          <button
            key={answerIndex}
            type="button"
            disabled={answered}
            onClick={() => onAnswer(answerIndex)}
            data-state={st}
            data-answer-index={answerIndex}
            className={`group flex min-h-16 w-full items-center gap-3 rounded-[20px] px-4 py-3 text-left text-lg leading-snug font-medium transition duration-200 outline-none select-none active:scale-[0.98] disabled:cursor-default disabled:active:scale-100 md:px-5 ${CHOICE_STYLES[st]} ${
              st === 'wrong' ? 'animate-shake' : st === 'right' && entry?.correct ? 'animate-right-glow' : ''
            }`}
          >
            <span
              className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold ${LETTER_STYLES[st]}`}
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

interface NumericEntryProps {
  question: NumericQuestion
  entry: GivenAnswer | undefined
  onAnswer: (value: number) => void
}

export function NumericEntry({ question: q, entry, onAnswer }: NumericEntryProps) {
  const [input, setInput] = useState('')
  const [error, setError] = useState<string | null>(null)
  const answered = entry !== undefined

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (answered) return
    const value = parseNumberInput(input)
    if (value === null) {
      setError('Bitte gib eine Zahl ein, z. B. 12,5 oder 1.250,5 (ohne Einheit).')
      return
    }
    setError(null)
    onAnswer(value)
  }

  const frame = !answered
    ? 'glass focus-within:border-white/70'
    : entry.correct
      ? 'border border-emerald-400/80 bg-emerald-500/20'
      : 'border border-red-400/80 bg-red-500/20'

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <label htmlFor="learn-input" className="text-sm font-medium text-zinc-300">
        Deine Lösung
      </label>
      <div className="flex items-stretch gap-2">
        <button
          type="button"
          onClick={() => setInput((v) => (v.trim().startsWith('-') ? v.trim().slice(1) : `-${v.trim()}`))}
          disabled={answered}
          className="btn-secondary min-w-14 shrink-0 px-0 text-xl"
          aria-label="Vorzeichen wechseln"
          title="Vorzeichen wechseln (+/−)"
        >
          ±
        </button>
        <div
          className={`flex min-h-14 flex-1 items-center gap-3 rounded-[20px] px-4 transition ${frame} ${
            !answered ? '' : entry.correct ? 'animate-right-glow' : 'animate-shake'
          }`}
        >
          <input
            id="learn-input"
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
            readOnly={answered}
            placeholder="z. B. 12,5"
            aria-invalid={error !== null}
            aria-describedby={error ? 'learn-error' : undefined}
            className="w-full min-w-0 bg-transparent text-2xl font-semibold tabular-nums outline-none placeholder:text-zinc-400"
          />
          {q.unit && (
            <span className="shrink-0 text-xl font-semibold text-zinc-300">
              <MathText text={q.unit} />
            </span>
          )}
        </div>
      </div>
      {!answered && !error && numberInputEcho(input) && (
        <p className="text-sm text-zinc-300" aria-live="polite">
          Erkannt als <strong>{numberInputEcho(input)}</strong>
        </p>
      )}
      {error && (
        <p id="learn-error" role="alert" className="text-sm font-medium text-red-400">
          {error}
        </p>
      )}
      {!answered ? (
        <button type="submit" className="btn-primary w-full sm:w-auto sm:self-start">
          Prüfen
        </button>
      ) : (
        <p className=" text-zinc-300">
          Deine Antwort: <strong>{formatNumber(entry.given)}</strong>
          {q.unit ? ' ' : ''}
          {q.unit && <MathText text={q.unit} />}
        </p>
      )}
    </form>
  )
}
