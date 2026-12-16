import { useSyncExternalStore } from 'react'
import { isSoundEnabled, subscribeSound } from '../lib/sound.ts'

/** Whether the optional sounds are switched on (on this device). */
export function useSoundEnabled(): boolean {
  return useSyncExternalStore(subscribeSound, isSoundEnabled, () => false)
}
