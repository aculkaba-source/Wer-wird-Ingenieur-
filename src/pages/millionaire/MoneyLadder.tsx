import { Check } from '../../components/icons.tsx'
import { isSafetyStage, prizeForStage } from '../../lib/millionaire.ts'
import { formatEuro } from '../../lib/numbers.ts'

interface MoneyLadderProps {
  stages: number
  /** 0-based index of the current question */
  current: number
  /** stages answered correctly */
  reached: number
  /** stage that was just reached: glows briefly */
  justReached?: number
}

export function MoneyLadder({ stages, current, reached, justReached }: MoneyLadderProps) {
  const rows = Array.from({ length: stages }, (_, i) => stages - i)
  return (
    <ol className="flex flex-col gap-0.5 rounded-2xl border border-white/10 bg-black/25 p-2" aria-label="Gewinnleiter">
      {rows.map((stage) => {
        const isCurrent = stage === current + 1
        const done = stage <= reached
        const safe = isSafetyStage(stage)
        return (
          <li
            key={stage}
            aria-current={isCurrent ? 'step' : undefined}
            className={`flex items-center justify-between rounded-lg px-3 py-1 text-sm tabular-nums transition-colors ${
              stage === justReached ? 'animate-step-up' : ''
            } ${
              isCurrent
                ? 'bg-show-locked font-bold text-slate-950'
                : safe
                  ? 'font-bold text-white'
                  : done
                    ? 'text-show-gold/60'
                    : 'text-show-gold'
            }`}
          >
            <span className="flex w-10 items-center gap-1">
              {done ? <Check size={14} aria-label="geschafft" /> : null}
              <span className={isCurrent ? '' : 'opacity-70'}>{stage}</span>
            </span>
            <span>
              {formatEuro(prizeForStage(stage))}
              {safe && <span className="sr-only"> (Sicherheitsstufe)</span>}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
