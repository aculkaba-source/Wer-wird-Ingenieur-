import { boxLabel, type ProgressSummary } from '../lib/leitner.ts'

/** Thin progress bar, value 0…1. `light`: white on a translucent track, for coloured tiles. */
export function ProgressBar({
  value,
  label,
  className = '',
  tone = 'accent',
}: {
  value: number
  label: string
  className?: string
  tone?: 'accent' | 'light'
}) {
  const percent = Math.round(Math.min(Math.max(value, 0), 1) * 100)
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className={`h-1.5 overflow-hidden rounded-full ${tone === 'light' ? 'bg-white/30' : 'bg-zinc-800'} ${className}`}
    >
      <div
        className={`h-full origin-left animate-bar-in rounded-full transition-[width] duration-500 ${
          tone === 'light' ? 'bg-white' : 'bg-accent-400'
        }`}
        style={{ width: `${percent}%` }}
      />
    </div>
  )
}

/** shades of the card box: new questions grey, then brighter blue box by box */
const BOX_COLORS = ['#3a3a3f', '#14417f', '#1a5bb5', '#2a76de', '#4f94f0', '#8fc0ff']

/** The card box as one stacked bar (Neu, Fach 1 … Fach 5) with the numbers below. */
export function BoxCounts({ summary }: { summary: ProgressSummary }) {
  const total = Math.max(summary.total, 1)
  return (
    <div>
      <div className="flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
        {summary.boxes.map((n, box) =>
          n > 0 ? (
            <span
              key={box}
              className="h-full origin-left animate-bar-in"
              style={{ width: `${(n / total) * 100}%`, background: BOX_COLORS[box] }}
            />
          ) : null,
        )}
      </div>
      <ol className="mt-4 grid grid-cols-3 gap-x-3 gap-y-3 sm:grid-cols-6" aria-label="Fragen pro Fach im Karteikasten">
        {summary.boxes.map((n, box) => (
          <li key={box} className="flex items-start gap-2">
            <span
              className="mt-1 size-2.5 shrink-0 rounded-full"
              style={{ background: BOX_COLORS[box] }}
              aria-hidden="true"
            />
            <span>
              <span className="block text-xs font-medium text-zinc-400">{boxLabel(box)}</span>
              <span className="block text-lg font-bold tabular-nums">{n}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}
