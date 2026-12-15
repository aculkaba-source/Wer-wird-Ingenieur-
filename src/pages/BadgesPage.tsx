import { Link } from 'react-router'
import { ChevronLeft, Medal } from '../components/icons.tsx'
import { ProgressBar } from '../components/Progress.tsx'
import { useMotivation, type BadgeState } from '../data/useMotivation.ts'
import { formatNumber } from '../lib/numbers.ts'

const dateFormat = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium' })

export function BadgesPage() {
  const motivation = useMotivation()
  const badges = motivation?.badges ?? []
  const general = badges.filter((b) => !b.subjectId)
  const subjects = badges.filter((b) => b.subjectId)

  return (
    <main className="safe-page mx-auto max-w-4xl">
      <Link to="/" className="link-back">
        <ChevronLeft size={18} /> Startseite
      </Link>
      <h1 className="mt-2 flex items-center gap-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
        <Medal size={28} className="text-amber-500" /> Abzeichen
      </h1>
      {motivation && (
        <p className="mt-1 text-slate-500 dark:text-slate-400">
          {motivation.earnedCount} von {badges.length} erreicht
        </p>
      )}

      <BadgeGrid title="Allgemein" badges={general} />
      {subjects.length > 0 && <BadgeGrid title="Fächer meistern" badges={subjects} />}
    </main>
  )
}

function BadgeGrid({ title, badges }: { title: string; badges: BadgeState[] }) {
  return (
    <section className="mt-6">
      <h2 className="mb-3 text-lg font-bold">{title}</h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {badges.map((b) => (
          <li
            key={b.id}
            data-badge={b.id}
            data-earned={b.earned}
            className={`card flex items-start gap-4 ${
              b.earned ? 'border-amber-300 dark:border-amber-700' : 'opacity-70'
            }`}
          >
            <span
              className={`grid size-14 shrink-0 place-items-center rounded-2xl text-3xl ${
                b.earned ? 'bg-amber-50 dark:bg-amber-950/60' : 'bg-slate-100 grayscale dark:bg-slate-800'
              }`}
              aria-hidden="true"
            >
              {b.icon}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-bold">{b.title}</p>
              <p className="text-sm text-slate-600 dark:text-slate-300">{b.description}</p>
              {b.earned ? (
                <p className="mt-1 text-sm font-medium text-amber-700 dark:text-amber-300">
                  {b.earnedAt ? `Erreicht am ${dateFormat.format(new Date(b.earnedAt))}` : 'Erreicht'}
                </p>
              ) : (
                b.progress && (
                  <div className="mt-2">
                    <ProgressBar value={b.progress.value / b.progress.target} label={`Fortschritt ${b.title}`} />
                    <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      {formatNumber(b.progress.value)} / {formatNumber(b.progress.target)}
                    </p>
                  </div>
                )
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
