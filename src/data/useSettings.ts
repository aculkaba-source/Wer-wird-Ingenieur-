import { useLiveQuery } from 'dexie-react-hooks'
import { getSettings } from '../db/repo.ts'
import type { Settings } from '../lib/settings.ts'

/** The current settings (they also change when another device syncs); undefined while loading. */
export function useSettings(): Settings | undefined {
  return useLiveQuery(() => getSettings(), [])
}
