import { MathText } from '../../components/MathText.tsx'
import { Phone, Users } from '../../components/icons.tsx'
import { formatNumber } from '../../lib/numbers.ts'
import { LETTERS, type AudienceResult, type PlayedQuestion } from './gameState.ts'

/**
 * Publikumsjoker result. MC: one column per answer in display order (one colour, no legend –
 * every column carries its percentage). Numeric: an estimated range.
 */
export function AudiencePanel({
  result,
  item,
  removed,
}: {
  result: AudienceResult
  item: PlayedQuestion
  removed: number[]
}) {
  const q = item.question
  return (
    <section className="show-panel animate-pop" aria-label="Ergebnis des Publikumsjokers">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold tracking-wide text-indigo-200 uppercase">
        <Users size={16} /> Das Publikum hat abgestimmt
      </h3>
      {result.kind === 'mc' ? (
        <div className="mx-auto flex max-w-xs items-end justify-around">
          {item.order.map((answerIndex, pos) => {
            const gone = removed.includes(answerIndex)
            const pct = result.votes[answerIndex]
            return (
              <div key={pos} className="flex w-12 flex-col items-center">
                <span className="mb-1 text-sm font-semibold text-white tabular-nums">{gone ? '–' : `${pct} %`}</span>
                <div className="flex h-24 w-6 items-end">
                  <div
                    className="w-6 rounded-t bg-indigo-300 transition-[height] duration-700"
                    style={{ height: gone ? 0 : `${Math.max(pct, 1)}%` }}
                  />
                </div>
                <span className="mt-1 w-full border-t border-white/25 pt-1 text-center text-sm font-bold text-show-gold">
                  {LETTERS[pos]}
                </span>
              </div>
            )
          })}
        </div>
      ) : (
        <p className="text-lg">
          Das Publikum schätzt: zwischen <strong>{formatNumber(result.range.low)}</strong> und{' '}
          <strong>{formatNumber(result.range.high)}</strong>
          {q.type === 'numeric' && q.unit ? (
            <>
              {' '}
              <MathText text={q.unit} />
            </>
          ) : null}
          .
        </p>
      )}
    </section>
  )
}

export function PhonePanel({ hint }: { hint: string }) {
  return (
    <section className="show-panel animate-pop" aria-label="Telefonjoker">
      <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold tracking-wide text-indigo-200 uppercase">
        <Phone size={16} /> Dein Telefonjoker meint
      </h3>
      <p className="text-lg leading-snug">
        „<MathText text={hint} />“
      </p>
    </section>
  )
}
