import { useEffect, useRef, useState } from 'react'
import { useMotivation } from '../data/useMotivation.ts'
import { awardBadges } from '../db/repo.ts'
import { celebrate } from '../lib/confetti.ts'
import { playSound } from '../lib/sound.ts'

/**
 * Stores badges as soon as they are reached (so they stay even if, say, mastered questions drop
 * back in the card box) and announces new ones with a small notice at the bottom. The notice lets
 * taps through, so it never blocks an answer or the "next" button during a round.
 */
export function BadgeWatcher() {
  const motivation = useMotivation()
  const [announced, setAnnounced] = useState<{ icon: string; title: string }[]>([])
  const busy = useRef(false)

  useEffect(() => {
    if (!motivation || busy.current) return
    const fresh = motivation.badges.filter((b) => b.reached && b.earnedAt === null)
    if (fresh.length === 0) return
    busy.current = true
    awardBadges(fresh)
      .then((added) => {
        const shown = fresh.filter((b) => added.includes(b.id))
        if (shown.length === 0) return
        setAnnounced(shown.map((b) => ({ icon: b.icon, title: b.title })))
        playSound('badge')
        celebrate(70)
      })
      .catch((e: unknown) => console.error(e))
      .finally(() => {
        busy.current = false
      })
  }, [motivation])

  useEffect(() => {
    if (announced.length === 0) return
    const t = setTimeout(() => setAnnounced([]), 5000)
    return () => clearTimeout(t)
  }, [announced])

  if (announced.length === 0) return null
  const [first] = announced
  return (
    <div
      className="pointer-events-none fixed inset-x-0 z-50 flex justify-center px-4"
      style={{ bottom: 'max(1rem, env(safe-area-inset-bottom))' }}
    >
      <div
        role="status"
        className="flex max-w-md animate-pop items-center gap-3 rounded-2xl border border-amber-200 bg-white/95 px-5 py-3 shadow-xl dark:border-amber-800 dark:bg-slate-900/95"
      >
        <span className="text-3xl" aria-hidden="true">
          {first.icon}
        </span>
        <span>
          <span className="block text-xs font-semibold tracking-wide text-amber-700 uppercase dark:text-amber-300">
            {announced.length === 1 ? 'Neues Abzeichen' : `${announced.length} neue Abzeichen`}
          </span>
          <span className="block font-bold">
            {announced.length === 1 ? first.title : announced.map((a) => a.title).join(', ')}
          </span>
        </span>
      </div>
    </div>
  )
}
