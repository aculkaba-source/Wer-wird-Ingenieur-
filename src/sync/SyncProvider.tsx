import type { User } from '@supabase/supabase-js'
import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { db } from '../db/db.ts'
import { getSupabase, syncConfigured } from './client.ts'
import { attachUser, clearLocalState, getSyncMeta, pendingChanges, syncOnce } from './engine.ts'
import { authErrorMessage, syncErrorMessage } from './messages.ts'
import { supabaseRemote, SyncError } from './remote.ts'
import { SyncContext, type SyncContextValue, type SyncStatus } from './useSync.ts'

/** Wait this long after a local change before uploading, so a Lernmodus round is not sent answer by answer. */
const PUSH_DELAY_MS = 3000
/** When the app comes back to the foreground, sync again if the last sync is older than this. */
const RESUME_SYNC_AFTER_MS = 60_000

/**
 * Keeps the local learning state in sync with the Supabase account: when the app starts, shortly
 * after every change (so after every round), when the device is online again and when the app
 * returns to the foreground.
 */
export function SyncProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SyncStatus>(syncConfigured ? 'starting' : 'disabled')
  const [error, setError] = useState<string | null>(null)
  const meta = useLiveQuery(() => getSyncMeta(db), [], null)
  const pending = useLiveQuery(() => pendingChanges(db), [], 0)
  const userRef = useRef<{ id: string; email: string | null } | null>(null)
  const running = useRef<Promise<void> | null>(null)
  const again = useRef(false)
  const lastSyncRef = useRef(0)
  const attaching = useRef<{ id: string; done: Promise<void> } | null>(null)

  const runSync = useCallback(async (): Promise<void> => {
    if (!userRef.current) return
    if (running.current) {
      again.current = true
      return running.current
    }
    const job = (async () => {
      do {
        again.current = false
        const user = userRef.current
        if (!user) return
        setStatus('syncing')
        try {
          const client = await getSupabase()
          await syncOnce(db, supabaseRemote(client, user.id))
          lastSyncRef.current = Date.now()
          setStatus('synced')
          setError(null)
        } catch (e) {
          console.error(e)
          const offline = !navigator.onLine || (e instanceof SyncError && e.offline)
          setStatus(offline ? 'offline' : 'error')
          setError(offline ? null : syncErrorMessage(e))
          return
        }
      } while (again.current)
    })()
    running.current = job
    try {
      await job
    } finally {
      running.current = null
    }
  }, [])

  // verifyCode and the SIGNED_IN event both report the same sign-in: attach the user only once
  const signedIn = useCallback(
    async (user: User) => {
      let attach = attaching.current
      if (attach?.id !== user.id) {
        userRef.current = null
        attach = { id: user.id, done: attachUser(db, user.id, user.email ?? null) }
        attaching.current = attach
      }
      try {
        await attach.done
      } catch (e) {
        attaching.current = null
        throw e
      }
      // only now may anything be uploaded: data of another account has been removed by attachUser
      userRef.current = { id: user.id, email: user.email ?? null }
      await runSync()
    },
    [runSync],
  )

  const forgetUser = () => {
    userRef.current = null
    attaching.current = null
  }

  // app start: restore the stored session and follow sign-in / sign-out
  useEffect(() => {
    if (!syncConfigured) return
    let cancelled = false
    let unsubscribe = () => {}
    getSupabase()
      .then((client) => {
        if (cancelled) return
        const { data } = client.auth.onAuthStateChange((event, session) => {
          // defer: calling other Supabase methods inside this callback can block the client
          setTimeout(() => {
            if (cancelled) return
            if (session?.user && (event === 'INITIAL_SESSION' || event === 'SIGNED_IN')) {
              signedIn(session.user).catch((e: unknown) => {
                console.error(e)
                setStatus('error')
                setError(syncErrorMessage(e))
              })
            } else if (event === 'SIGNED_OUT' || (event === 'INITIAL_SESSION' && !session)) {
              forgetUser()
              setStatus('signedOut')
            }
          }, 0)
        })
        unsubscribe = () => data.subscription.unsubscribe()
      })
      .catch((e: unknown) => {
        // the sync code could not be loaded (offline?): the app keeps working on this device
        console.error(e)
        setStatus(navigator.onLine ? 'error' : 'offline')
        setError(navigator.onLine ? syncErrorMessage(e) : null)
      })
    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [signedIn])

  // upload shortly after local changes
  useEffect(() => {
    if (pending === 0 || !userRef.current) return
    const t = setTimeout(() => void runSync(), PUSH_DELAY_MS)
    return () => clearTimeout(t)
  }, [pending, runSync])

  // back online, back in the foreground
  useEffect(() => {
    const onOnline = () => void runSync()
    const onVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastSyncRef.current > RESUME_SYNC_AFTER_MS) {
        void runSync()
      }
    }
    window.addEventListener('online', onOnline)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener('online', onOnline)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [runSync])

  const requestCode = useCallback(async (email: string) => {
    const client = await getSupabase()
    const { error } = await client.auth.signInWithOtp({ email, options: { shouldCreateUser: true } })
    if (error) throw new Error(authErrorMessage(error))
  }, [])

  const verifyCode = useCallback(
    async (email: string, code: string) => {
      const client = await getSupabase()
      const { data, error } = await client.auth.verifyOtp({ email, token: code, type: 'email' })
      if (error) throw new Error(authErrorMessage(error))
      if (data.user) await signedIn(data.user)
    },
    [signedIn],
  )

  const signOut = useCallback(
    async (force = false) => {
      if (running.current) await running.current
      if ((await pendingChanges(db)) > 0) {
        await runSync()
        if ((await pendingChanges(db)) > 0 && !force) return false
      }
      const client = await getSupabase()
      // only this device; other devices stay signed in
      await client.auth.signOut({ scope: 'local' })
      forgetUser()
      await clearLocalState(db)
      setStatus('signedOut')
      setError(null)
      return true
    },
    [runSync],
  )

  const value = useMemo<SyncContextValue>(
    () => ({
      status,
      email: meta?.email ?? null,
      lastSyncAt: meta?.lastSyncAt ?? null,
      pending,
      error,
      requestCode,
      verifyCode,
      syncNow: runSync,
      signOut,
    }),
    [status, meta, pending, error, requestCode, verifyCode, runSync, signOut],
  )

  return <SyncContext value={value}>{children}</SyncContext>
}
