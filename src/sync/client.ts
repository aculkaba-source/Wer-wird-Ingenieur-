import type { SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()

/** Login and sync are available once both public values are set (see README, phase 3). */
export const syncConfigured = Boolean(url && key)

let client: Promise<SupabaseClient> | null = null

/** The Supabase client, loaded on demand so the app starts just as fast without sync. */
export function getSupabase(): Promise<SupabaseClient> {
  if (!syncConfigured) return Promise.reject(new Error('Sync ist nicht eingerichtet.'))
  client ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(url!, key!, {
      auth: {
        // stay signed in on this device; the session is renewed automatically
        persistSession: true,
        autoRefreshToken: true,
        // sign-in works with a code, never with a link
        detectSessionInUrl: false,
      },
    }),
  )
  return client
}
