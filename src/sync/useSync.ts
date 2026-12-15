import { createContext, use } from 'react'

/**
 * disabled: no Supabase values configured · starting: checking the stored session ·
 * signedOut: works locally only · syncing / synced / offline / error: signed in
 */
export type SyncStatus = 'disabled' | 'starting' | 'signedOut' | 'syncing' | 'synced' | 'offline' | 'error'

export interface SyncContextValue {
  status: SyncStatus
  /** e-mail address of the signed-in account */
  email: string | null
  /** ISO timestamp of the last completed sync */
  lastSyncAt: string | null
  /** local changes that are not uploaded yet */
  pending: number
  /** German error text of the last failed sync */
  error: string | null
  /** Sends a sign-in code by e-mail; throws an Error with a German message. */
  requestCode: (email: string) => Promise<void>
  /** Signs in with the code from the e-mail; throws an Error with a German message. */
  verifyCode: (email: string, code: string) => Promise<void>
  syncNow: () => Promise<void>
  /**
   * Signs out and removes the learning state from this device (it stays in the account).
   * Returns false, without signing out, if changes could not be uploaded and force is not set.
   */
  signOut: (force?: boolean) => Promise<boolean>
}

export const SyncContext = createContext<SyncContextValue | null>(null)

export function useSync(): SyncContextValue {
  const ctx = use(SyncContext)
  if (!ctx) throw new Error('useSync must be used inside <SyncProvider>')
  return ctx
}
