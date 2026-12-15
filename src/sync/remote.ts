import type { SupabaseClient } from '@supabase/supabase-js'
import type { SyncTable } from '../db/db.ts'
import { CONFLICT_COLUMNS, type RemoteRows } from './mapping.ts'

/** The server side of the sync; implemented with Supabase, and in memory for tests. */
export interface RemoteStore {
  /** Inserts or updates rows; the server keeps a stored row if it is at least as new. */
  upsert<T extends SyncTable>(table: T, rows: RemoteRows[T][]): Promise<void>
  /** Rows with synced_at ≥ since (all if null), ordered by synced_at. */
  pull<T extends SyncTable>(table: T, since: string | null, offset: number, limit: number): Promise<RemoteRows[T][]>
}

export class SyncError extends Error {
  /** true if the device seems to be offline */
  readonly offline: boolean
  constructor(message: string, offline = false) {
    super(message)
    this.name = 'SyncError'
    this.offline = offline
  }
}

const isNetworkError = (message: string) => /fetch|network|load failed|offline/i.test(message)

export function supabaseRemote(client: SupabaseClient, userId: string): RemoteStore {
  const fail = (action: string, error: { message: string; code?: string }): never => {
    throw new SyncError(
      `${action}: ${error.message}${error.code ? ` (${error.code})` : ''}`,
      isNetworkError(error.message),
    )
  }
  return {
    async upsert(table, rows) {
      if (rows.length === 0) return
      const { error } = await client.from(table).upsert(rows, { onConflict: CONFLICT_COLUMNS[table] })
      if (error) fail(`Hochladen (${table})`, error)
    },
    async pull(table, since, offset, limit) {
      let query = client.from(table).select('*').eq('user_id', userId)
      if (since !== null) query = query.gte('synced_at', since)
      const { data, error } = await query.order('synced_at').range(offset, offset + limit - 1)
      if (error) fail(`Herunterladen (${table})`, error)
      return (data ?? []) as never
    },
  }
}
