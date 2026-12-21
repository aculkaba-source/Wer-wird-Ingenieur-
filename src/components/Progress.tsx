import { boxLabel, type ProgressSummary } from '../lib/leitner.ts'

/** Thin progress bar, value 0…1. */
export function ProgressBar({ value, label, className = '' }: { value: number; label: string; className?: string }) {
  const percent = Math.round(Math.min(Math.max(value, 0), 1) * 100)
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className={`h-2 overflow-hidden rounded-full bg-slate-800 ${className}`}
    >
      <div
        className="h-full origin-left animate-bar-in rounded-full transition-[width] duration-500 bg-accent-400"
        style={{ width: `${percent}%` }}
      />
    </div>
  )
}

/** Number of questions per box: Neu, Fach 1 … Fach 5. */
export function BoxCounts({ summary }: { summary: ProgressSummary }) {
  return (
    <ol className="grid grid-cols-3 gap-2 sm:grid-cols-6" aria-label="Fragen pro Fach im Karteikasten">
      {summary.boxes.map((n, box) => (
        <li
          key={box}
          className={`rounded-xl px-3 py-2 text-center ${
            box === 5 ? ' bg-emerald-950 text-emerald-200' : ' bg-slate-800 text-slate-200'
          }`}
        >
          <span className="block text-xs font-medium opacity-75">{boxLabel(box)}</span>
          <span className="block text-lg font-bold tabular-nums">{n}</span>
        </li>
      ))}
    </ol>
  )
}
