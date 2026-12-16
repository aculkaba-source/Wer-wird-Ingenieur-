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
  /** id of the account the local learning state belongs to */
  userId: string | null
  /** signed in with a friend's anonymous guest account (only on this device) */
  guest: boolean
  /** ISO timestamp of the last completed sync */
  lastSyncAt: string | null
  /** local changes that are not uploaded yet */
  pending: number
  /** German error text of the last failed sync */
  error: string | null
  /** Signs in with e-mail address and password; throws an Error with a German message. */
  signIn: (email: string, password: string) => Promise<void>
  syncNow: () => Promise<void>
  /**
   * Signs out and removes the learning state from this device (it stays in the account).
   * Returns false, without signing out, if changes could not be uploaded and force is not set.
   */
  signOut: (force?: boolean) => Promise<boolean>
  /**
   * Joins the leaderboard. Without a signed-in account, an anonymous guest account is created
   * first (only if code and nickname are accepted). Throws an Error with a German message.
   */
  joinLeaderboard: (code: string, nickname: string) => Promise<void>
  /**
   * Deletes the account with all its data on the server and signs out. keepLocalData keeps the
   * learning state on this device (a friend leaving the leaderboard).
   */
  deleteAccount: (keepLocalData: boolean) => Promise<void>
}

export const SyncContext = createContext<SyncContextValue | null>(null)

export function useSync(): SyncContextValue {
  const ctx = use(SyncContext)
  if (!ctx) throw new Error('useSync must be used inside <SyncProvider>')
  return ctx
}
