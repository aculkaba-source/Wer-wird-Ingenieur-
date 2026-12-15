import type { SyncTable } from '../db/db.ts'
import { CONFLICT_COLUMNS, type RemoteRow, type RemoteRows } from './mapping.ts'
import type { RemoteStore } from './remote.ts'

/**
 * In-memory stand-in for the Supabase tables, with the same rules as the SQL triggers:
 * synced_at is set by the "server", and an update only wins if its updated_at is newer.
 */
export class FakeRemote implements RemoteStore {
  readonly tables: { [T in SyncTable]: Map<string, RemoteRows[T]> } = {
    card_progress: new Map(),
    game_results: new Map(),
    user_stats: new Map(),
  }
  /** server clock; every write advances it by two minutes so the pull overlap stays visible in tests */
  private clock = Date.parse('2026-12-15T12:00:00.000Z')
  /** called before each upsert, e.g. to simulate a change on the device while uploading */
  beforeUpsert: (() => Promise<void>) | null = null
  offline = false
  requests = 0

  private tick(): string {
    this.clock += 120_000
    return new Date(this.clock).toISOString()
  }

  private key(table: SyncTable, row: RemoteRow): string {
    const r = row as unknown as Record<string, unknown>
    return CONFLICT_COLUMNS[table]
      .split(',')
      .map((c) => String(r[c]))
      .join('|')
  }

  async upsert<T extends SyncTable>(table: T, rows: RemoteRows[T][]): Promise<void> {
    this.requests++
    if (this.offline) throw new TypeError('Failed to fetch')
    await this.beforeUpsert?.()
    const store = this.tables[table] as Map<string, RemoteRows[T]>
    for (const row of rows) {
      const key = this.key(table, row)
      const stored = store.get(key)
      if (stored && Date.parse(row.updated_at) <= Date.parse(stored.updated_at)) continue
      store.set(key, { ...stored, ...row, synced_at: this.tick() })
    }
  }

  async pull<T extends SyncTable>(table: T, since: string | null, offset: number, limit: number) {
    this.requests++
    if (this.offline) throw new TypeError('Failed to fetch')
    const rows = [...(this.tables[table] as Map<string, RemoteRows[T]>).values()]
      .filter((r) => since === null || Date.parse(r.synced_at!) >= Date.parse(since))
      .sort((a, b) => Date.parse(a.synced_at!) - Date.parse(b.synced_at!))
    return rows.slice(offset, offset + limit)
  }
}
