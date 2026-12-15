import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { countIntroduced, getProgress, getSettings, leitnerState } from '../db/repo.ts'
import { learningDay, type LeitnerState } from '../lib/leitner.ts'

/**
 * The current learning day. Re-checked when the app comes back to the foreground, because the
 * installed web app on the iPad can stay open for days.
 */
export function useToday(): string {
  const [today, setToday] = useState(() => learningDay())
  useEffect(() => {
    const update = () => setToday(learningDay())
    document.addEventListener('visibilitychange', update)
    window.addEventListener('focus', update)
    const timer = setInterval(update, 60_000)
    return () => {
      document.removeEventListener('visibilitychange', update)
      window.removeEventListener('focus', update)
      clearInterval(timer)
    }
  }, [])
  return today
}

/** Card box state per question ID (all subjects if subjectId is omitted); undefined while loading. */
export function useLeitnerStates(subjectId?: string): Map<string, LeitnerState> | undefined {
  return useLiveQuery(
    async () => new Map((await getProgress(subjectId)).map((r) => [r.questionId, leitnerState(r)])),
    [subjectId],
  )
}

/** How many new questions the Lernmodus may still introduce today in this subject. */
export function useNewAllowance(subjectId: string, today: string): { allowance: number; limit: number } | undefined {
  return useLiveQuery(async () => {
    const [settings, introduced] = await Promise.all([getSettings(), countIntroduced(subjectId, today)])
    return { allowance: Math.max(0, settings.newPerDay - introduced), limit: settings.newPerDay }
  }, [subjectId, today])
}
