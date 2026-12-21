import { Link } from 'react-router'
import { syncConfigured } from '../sync/client.ts'
import { Home, Medal, Podium, Settings } from './icons.tsx'
import { SyncBadge } from './SyncBadge.tsx'

export type Tab = 'home' | 'leaderboard' | 'badges' | 'settings'

const TABS = [
  { key: 'home', to: '/', label: 'Übersicht', Icon: Home },
  { key: 'leaderboard', to: '/bestenliste', label: 'Bestenliste', Icon: Podium },
  { key: 'badges', to: '/abzeichen', label: 'Abzeichen', Icon: Medal },
  { key: 'settings', to: '/einstellungen', label: 'Einstellungen', Icon: Settings },
] as const

/**
 * Floating glass tab bar of the main pages: on iPad and desktop at the top in the middle (like the Apple TV),
 * on the iPhone at the bottom within thumb reach.
 */
export function AppNav({ current }: { current: Tab }) {
  // without sync there is no leaderboard
  const tabs = TABS.filter((t) => t.key !== 'leaderboard' || syncConfigured)
  return (
    <>
      <nav
        aria-label="Hauptmenü"
        className="pointer-events-none fixed inset-x-0 top-0 z-30 hidden items-center justify-center pt-[max(1rem,env(safe-area-inset-top))] md:flex"
      >
        <div className="pointer-events-auto flex gap-1 rounded-full glass-bar p-1.5 shadow-xl shadow-black/30">
          {tabs.map((t) => {
            const active = t.key === current
            return (
              <Link
                key={t.key}
                to={t.to}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-11 items-center rounded-full px-5 text-[15px] font-semibold transition ${
                  active ? 'bg-white text-black' : 'text-zinc-100 hover:bg-white/15'
                }`}
              >
                {t.label}
              </Link>
            )
          })}
        </div>
        <div className="pointer-events-auto absolute right-[max(2.5rem,env(safe-area-inset-right))]">
          <SyncBadge compact />
        </div>
      </nav>

      <nav
        aria-label="Hauptmenü"
        className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 grid rounded-full glass-bar p-1.5 shadow-xl shadow-black/40 md:hidden"
        style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
      >
        {tabs.map((t) => {
          const active = t.key === current
          return (
            <Link
              key={t.key}
              to={t.to}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-13 flex-col items-center justify-center gap-0.5 rounded-full text-[11px] leading-tight font-semibold transition ${
                active ? 'bg-white/[0.16] text-white' : 'text-zinc-300 hover:text-white'
              }`}
            >
              <t.Icon size={22} />
              {t.label}
            </Link>
          )
        })}
      </nav>
    </>
  )
}
