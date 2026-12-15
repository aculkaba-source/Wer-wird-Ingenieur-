/**
 * Small column chart: number of questions per difficulty 1–5.
 * One series → one colour, no legend; every column carries its count, so no y-axis is needed.
 */
export function DifficultyChart({ counts }: { counts: readonly number[] }) {
  const max = Math.max(1, ...counts)
  return (
    <figure className="m-0">
      <div
        className="flex h-24 items-end gap-3 border-b border-slate-200 px-1 dark:border-slate-700"
        aria-hidden="true"
      >
        {counts.map((n, i) => (
          <div key={i} className="flex h-full flex-1 flex-col items-center justify-end">
            <span className="mb-1 text-xs font-semibold text-slate-700 tabular-nums dark:text-slate-200">{n}</span>
            <div
              className="w-5 rounded-t bg-accent-500 dark:bg-accent-400"
              style={{ height: `${(n / max) * 64}px`, minHeight: n > 0 ? 2 : 0 }}
            />
          </div>
        ))}
      </div>
      <div className="flex gap-3 px-1 pt-1" aria-hidden="true">
        {counts.map((_, i) => (
          <span key={i} className="flex-1 text-center text-xs text-slate-500 dark:text-slate-400">
            {i + 1}
          </span>
        ))}
      </div>
      <figcaption className="mt-1 text-center text-xs text-slate-500 dark:text-slate-400">
        Fragen je Schwierigkeitsgrad (1 = leicht, 5 = schwer)
      </figcaption>
      <ul className="sr-only">
        {counts.map((n, i) => (
          <li key={i}>
            Schwierigkeit {i + 1}: {n} Fragen
          </li>
        ))}
      </ul>
    </figure>
  )
}
