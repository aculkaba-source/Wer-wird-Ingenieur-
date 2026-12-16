import { useEffect, useMemo } from 'react'
import { useAppData } from '../data/useAppData.ts'
import { useMotivation } from '../data/useMotivation.ts'
import { useLeitnerStates, useToday } from '../data/useProgress.ts'
import { publishedStats, statsSignature } from '../lib/leaderboard.ts'
import { publishStats, readPublished, writePublished } from '../sync/leaderboard.ts'
import { useSync } from '../sync/useSync.ts'

const PUBLISH_DELAY_MS = 2000

/**
 * Sends streak and % mastered per subject to the leaderboard after a sync, whenever they changed.
 * Weekly points need nothing extra: the database adds them up from the synced rounds.
 */
export function LeaderboardPublisher() {
  const { status, userId } = useSync()
  const motivation = useMotivation()
  const states = useLeitnerStates()
  const today = useToday()
  const { data } = useAppData()

  const stats = useMemo(() => {
    if (!motivation || !states) return null
    const subjects = data.subjects.map((s) => ({ id: s.subject.id, questionIds: s.questions.map((q) => q.id) }))
    return publishedStats(motivation.streak, today, subjects, states)
  }, [motivation, states, today, data])

  useEffect(() => {
    if (status !== 'synced' || !stats || !userId) return
    const signature = `${userId}|${statsSignature(stats)}`
    if (readPublished() === signature) return
    const t = setTimeout(() => {
      publishStats(stats)
        .then((member) => {
          if (member) writePublished(signature)
        })
        .catch((e: unknown) => console.warn('Bestenliste: Werte nicht gesendet', e))
    }, PUBLISH_DELAY_MS)
    return () => clearTimeout(t)
  }, [status, stats, userId])

  return null
}
