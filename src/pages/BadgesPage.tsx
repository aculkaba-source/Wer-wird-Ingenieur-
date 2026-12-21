import { AppNav } from '../components/AppNav.tsx'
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
    <>
      <AppNav current="badges" />
      <main className="tab-page">
        <h1 className="text-[34px] leading-tight font-extrabold tracking-tight md:text-4xl">Abzeichen</h1>
        {motivation && (
          <p className="mt-1 text-zinc-400">
            {motivation.earnedCount} von {badges.length} erreicht
          </p>
        )}

        <BadgeGrid title="Allgemein" badges={general} />
        {subjects.length > 0 && <BadgeGrid title="Fächer meistern" badges={subjects} />}
      </main>
    </>
  )
}

function BadgeGrid({ title, badges }: { title: string; badges: BadgeState[] }) {
  return (
    <section className="mt-8">
      <h2 className="mb-3 text-[22px] font-bold tracking-tight">{title}</h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {badges.map((b) => (
          <li
            key={b.id}
            data-badge={b.id}
            data-earned={b.earned}
            className={`card flex items-start gap-4 ${
              b.earned
                ? 'bg-[linear-gradient(135deg,rgb(245_197_66_/_0.16),rgb(28_28_31)_60%)] ring-1 ring-gold/40'
                : ''
            }`}
          >
            <span
              className={`grid size-14 shrink-0 place-items-center rounded-2xl text-3xl ${
                b.earned ? 'bg-gold/15' : 'bg-zinc-800 opacity-60 grayscale'
              }`}
              aria-hidden="true"
            >
              {b.icon}
            </span>
            <div className="min-w-0 flex-1">
              <p className={`font-bold ${b.earned ? '' : 'text-zinc-300'}`}>{b.title}</p>
              <p className="text-sm text-zinc-400">{b.description}</p>
              {b.earned ? (
                <p className="mt-1 text-sm font-semibold text-gold">
                  {b.earnedAt ? `Erreicht am ${dateFormat.format(new Date(b.earnedAt))}` : 'Erreicht'}
                </p>
              ) : (
                b.progress && (
                  <div className="mt-2">
                    <ProgressBar value={b.progress.value / b.progress.target} label={`Fortschritt ${b.title}`} />
                    <p className="mt-1 text-xs tabular-nums text-zinc-400">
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
