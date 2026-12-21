import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ConfirmDialog } from '../components/ConfirmDialog.tsx'
import { AppNav } from '../components/AppNav.tsx'
import { ChevronDown, Refresh, Share } from '../components/icons.tsx'
import { useAppData } from '../data/useAppData.ts'
import { pluralize } from '../lib/format.ts'
import { isIosBrowser } from '../lib/install.ts'
import {
  cleanNickname,
  NICKNAME_MAX,
  nicknameProblem,
  viewEntries,
  type LeaderboardRow,
  type LeaderboardView,
  type RankedEntry,
} from '../lib/leaderboard.ts'
import { ALL_SUBJECTS_ID } from '../lib/millionaire.ts'
import { formatEuro } from '../lib/numbers.ts'
import { syncConfigured } from '../sync/client.ts'
import { fetchLeaderboard, leaveLeaderboard, setNickname } from '../sync/leaderboard.ts'
import { useSync } from '../sync/useSync.ts'

type Board =
  | { state: 'loading' }
  | { state: 'join' }
  | { state: 'error'; message: string }
  | { state: 'ready'; rows: LeaderboardRow[] }

const inputClass = 'min-h-12 w-full rounded-2xl glass px-4 text-lg outline-none focus:border-white/70'

export function LeaderboardPage() {
  const sync = useSync()
  const signedIn = ['syncing', 'synced', 'offline', 'error'].includes(sync.status) && sync.userId !== null
  const [board, setBoard] = useState<Board>({ state: 'loading' })
  const [reload, setReload] = useState(0)

  const { status, syncNow } = sync
  const ready = status !== 'starting' && status !== 'disabled'
  useEffect(() => {
    if (!signedIn) return
    let cancelled = false
    // upload the latest rounds first, so the own points are up to date
    syncNow()
      .catch(() => {})
      .then(() => fetchLeaderboard())
      .then(
        (rows) => !cancelled && setBoard(rows === null ? { state: 'join' } : { state: 'ready', rows }),
        (e: unknown) => !cancelled && setBoard({ state: 'error', message: (e as Error).message }),
      )
    return () => {
      cancelled = true
    }
  }, [signedIn, reload, syncNow])
  // without an account there is nothing to load: show how to join
  const shown: Board = signedIn ? board : { state: 'join' }

  return (
    <>
      <AppNav current="leaderboard" />
      <main className="tab-page">
        <div className="mx-auto max-w-2xl">
          <h1 className="text-[34px] leading-tight font-extrabold tracking-tight md:text-4xl">Bestenliste</h1>
          <p className="mt-1 text-zinc-400">
            Lernt gemeinsam und spornt euch an – sichtbar sind nur Spitznamen und Punkte.
          </p>

          {!syncConfigured ? (
            <p className="card mt-6 text-zinc-300">Die Bestenliste ist in dieser Version der App nicht verfügbar.</p>
          ) : !ready || shown.state === 'loading' ? (
            <p className="card mt-6 text-zinc-500" role="status">
              Wird geladen …
            </p>
          ) : shown.state === 'join' ? (
            <JoinForm signedIn={signedIn} onJoined={() => setReload((n) => n + 1)} />
          ) : shown.state === 'error' ? (
            <section className="card mt-6" role="alert">
              <p className="font-semibold">Die Bestenliste konnte nicht geladen werden.</p>
              <p className="mt-1 text-sm text-zinc-300">{shown.message}</p>
              <button type="button" className="btn-secondary mt-4" onClick={() => setReload((n) => n + 1)}>
                <Refresh size={18} /> Erneut versuchen
              </button>
            </section>
          ) : (
            <>
              <Standings rows={shown.rows} onRefresh={() => setReload((n) => n + 1)} />
              <MyMembership rows={shown.rows} onChanged={() => setReload((n) => n + 1)} />
            </>
          )}
          <PrivacyNote />
        </div>
      </main>
    </>
  )
}

/* ---------------------------------------------------------------------------------------------- */

function JoinForm({ signedIn, onJoined }: { signedIn: boolean; onJoined: () => void }) {
  const { joinLeaderboard } = useSync()
  const [params] = useSearchParams()
  const [nickname, setNicknameInput] = useState('')
  const [code, setCode] = useState(() => params.get('code') ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Safari and the home screen app keep separate data on iPad and iPhone: join where you will play
  const installFirst = !signedIn && isIosBrowser()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const name = cleanNickname(nickname)
    const problem = nicknameProblem(name)
    if (problem) {
      setError(problem)
      return
    }
    if (!code.trim()) {
      setError('Bitte gib den Beitrittscode ein.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await joinLeaderboard(code.trim(), name)
      onJoined()
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <section className="card mt-6 space-y-4" aria-labelledby="join-title">
      <div>
        <h2 id="join-title" className="text-lg font-bold">
          Mitmachen
        </h2>
        <p className="mt-1 text-zinc-300">
          {signedIn
            ? 'Wähle einen Spitznamen und gib den Beitrittscode ein.'
            : 'Du brauchst kein Konto, keine E-Mail-Adresse und kein Passwort – nur einen Spitznamen und den Beitrittscode.'}
        </p>
      </div>

      {installFirst && (
        <div className="rounded-xl border p-4 text-sm border-amber-800 bg-amber-950 text-amber-100">
          <p className="font-semibold">Tipp: Erst die App installieren, dann mitmachen</p>
          <p className="mt-1">
            Safari und die App auf dem Home-Bildschirm speichern getrennt. Lege die App zuerst über{' '}
            <strong>Teilen</strong> <Share size={14} className="inline align-[-2px]" /> →{' '}
            <strong>„Zum Home-Bildschirm“</strong> an, öffne sie und tritt dort bei.
            {code.trim() && (
              <>
                {' '}
                Dein Beitrittscode: <strong className="font-mono">{code.trim()}</strong>
              </>
            )}
          </p>
        </div>
      )}

      <form onSubmit={submit} className="space-y-3" noValidate>
        <div className="space-y-1">
          <label htmlFor="nickname" className="block text-sm font-medium text-zinc-300">
            Spitzname
          </label>
          <input
            id="nickname"
            autoComplete="nickname"
            autoCapitalize="words"
            spellCheck={false}
            maxLength={NICKNAME_MAX}
            enterKeyHint="next"
            value={nickname}
            onChange={(e) => setNicknameInput(e.target.value)}
            className={inputClass}
            placeholder="z. B. Statik-Profi"
          />
          <p className="text-xs text-zinc-400">2–{NICKNAME_MAX} Zeichen. Bitte nicht dein voller Name.</p>
        </div>
        <div className="space-y-1">
          <label htmlFor="join-code" className="block text-sm font-medium text-zinc-300">
            Beitrittscode
          </label>
          <input
            id="join-code"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className={inputClass}
          />
        </div>
        <button type="submit" className="btn-primary w-full sm:w-auto" disabled={busy}>
          {busy ? 'Einen Moment …' : 'Mitmachen'}
        </button>
      </form>
      {error && (
        <p
          role="alert"
          className="rounded-2xl border border-red-500/30 bg-red-500/15 px-4 py-3 text-sm font-medium text-red-200"
        >
          {error}
        </p>
      )}

      {!signedIn && (
        <div className="space-y-1 border-t pt-4 text-sm border-zinc-800 text-zinc-400">
          <p>
            <strong className=" text-zinc-200">Gut zu wissen:</strong> Dein Spielstand gilt nur in dieser App auf diesem
            Gerät. Löschst du die App oder die Website-Daten, fängst du neu an.
          </p>
          <p>
            Du hast ein Konto mit E-Mail und Passwort?{' '}
            <Link to="/sync" className="font-medium underline text-accent-300">
              Dann melde dich zuerst an.
            </Link>
          </p>
        </div>
      )}
    </section>
  )
}

/* ---------------------------------------------------------------------------------------------- */

const VIEWS: { id: LeaderboardView; label: string }[] = [
  { id: 'week', label: 'Wochenliga' },
  { id: 'total', label: 'Gesamt' },
  { id: 'streak', label: 'Streak' },
  { id: 'mastery', label: 'Gemeistert' },
]

/** One option from a list (e.g. the subject) as a glass capsule; opens the native picker of iPad and iPhone. */
function ScopeSelect({
  label,
  options,
  selected,
  onSelect,
}: {
  label: string
  options: readonly { id: string; name: string }[]
  selected: string | undefined
  onSelect: (id: string) => void
}) {
  return (
    <label className="relative inline-flex">
      <span className="sr-only">{label}</span>
      <select
        value={selected}
        onChange={(e) => onSelect(e.target.value)}
        className="min-h-11 cursor-pointer appearance-none rounded-full glass py-0 pr-10 pl-4 text-[15px] font-semibold text-white outline-none focus-visible:border-white/70"
      >
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
      <ChevronDown size={16} className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2" />
    </label>
  )
}

// the points of the weekly league and the all-time ranking: all, the mixed Millionär or one subject
const ALL_POINTS = 'gesamt'

function Standings({ rows, onRefresh }: { rows: LeaderboardRow[]; onRefresh: () => void }) {
  const { data } = useAppData()
  const subjects = data.subjects.filter((s) => s.questions.length > 0).map((s) => s.subject)
  const [view, setView] = useState<LeaderboardView>('week')
  const [subjectId, setSubjectId] = useState<string | undefined>(subjects[0]?.id)
  // shared by the weekly league and the all-time ranking
  const [scope, setScope] = useState<string>(ALL_POINTS)
  const points = view === 'week' || view === 'total'
  const scopeSubject = scope === ALL_POINTS ? null : scope
  const subjectName = subjects.find((s) => s.id === scope)?.name ?? ''
  const mixed = scope === ALL_SUBJECTS_ID
  const scopes = [
    { id: ALL_POINTS, name: 'Alle Punkte' },
    { id: ALL_SUBJECTS_ID, name: 'Alle Fächer gemischt' },
    ...subjects,
  ]
  const entries = viewEntries(rows, view, points ? scopeSubject : subjectId)
  // the all-time ranking needs 20261216200000_leaderboard_total.sql in Supabase, the points per
  // subject 20261221120000_leaderboard_by_subject.sql
  const missing = !points
    ? null
    : scopeSubject !== null && rows.every((r) => (view === 'week' ? r.weekBySubject : r.totalBySubject) === null)
      ? 'Die Wertung nach Fächern wird gerade eingerichtet und erscheint hier bald.'
      : view === 'total' && rows.every((r) => r.totalPoints === null)
        ? 'Die Gesamtwertung wird gerade eingerichtet und erscheint hier bald.'
        : null

  const format = (v: number) => (points ? formatEuro(v) : view === 'streak' ? pluralize(v, 'Tag', 'Tage') : `${v} %`)
  const empty = {
    week: mixed
      ? 'Diese Woche hat noch niemand im Millionär mit allen Fächern gewonnen.'
      : scopeSubject
        ? `Diese Woche hat in ${subjectName} noch niemand Punkte. Spiel eine Runde!`
        : 'Diese Woche hat noch niemand Punkte. Spiel eine Runde!',
    total: mixed
      ? 'Im Millionär mit allen Fächern hat noch niemand gewonnen.'
      : scopeSubject
        ? `In ${subjectName} hat noch niemand Punkte. Spiel eine Runde!`
        : 'Noch hat niemand Punkte. Spiel eine Runde!',
    streak: 'Gerade hat niemand einen Streak.',
    mastery: 'In diesem Fach hat noch niemand Fragen gemeistert.',
  }[view]
  const since = {
    week: 'seit Montag, 4:00 Uhr',
    total: 'seit der Woche des Beitritts',
  }
  const restart = {
    week: 'Jeden Montag um 4:00 Uhr beginnt eine neue Woche.',
    total: 'Diese Wertung beginnt nie neu.',
  }
  const pointsExplanation = (v: 'week' | 'total') =>
    mixed
      ? `Gewinne aus dem Millionär mit Fragen aus allen Fächern ${since[v]}. ${restart[v]}`
      : scopeSubject
        ? `Punkte aus allen Modi in ${subjectName} ${since[v]}. Der Millionär mit allen Fächern zählt extra. ${restart[v]}`
        : v === 'week'
          ? `Punkte ${since.week} – gezählt wie beim Konto. ${restart.week}`
          : `Alle Punkte ${since.total} – gezählt wie beim Konto. ${restart.total}`
  const explanation = {
    week: pointsExplanation('week'),
    total: pointsExplanation('total'),
    streak: 'Lerntage am Stück mit mindestens 10 beantworteten Fragen.',
    mastery: 'Anteil der Fragen eines Fachs, die im Karteikasten in Fach 5 liegen.',
  }[view]

  return (
    <section className="mt-6 space-y-4" aria-label="Rangliste">
      <div className="flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Wertung" className="flex w-full gap-1 rounded-full glass p-1 sm:w-auto">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              role="tab"
              aria-selected={view === v.id}
              onClick={() => setView(v.id)}
              className={`min-h-10 flex-1 rounded-full px-1 text-sm font-semibold transition sm:flex-none sm:px-5 ${
                view === v.id ? 'bg-white text-black' : 'text-zinc-200 hover:bg-white/10'
              }`}
            >
              {v.label}
            </button>
          ))}
        </div>
        {points && <ScopeSelect label="Bereich" options={scopes} selected={scope} onSelect={setScope} />}
        {view === 'mastery' && (
          <ScopeSelect label="Fach" options={subjects} selected={subjectId} onSelect={setSubjectId} />
        )}
      </div>

      <div className="flex items-start gap-2">
        <p className="flex-1 text-sm text-zinc-400">{explanation}</p>
        <button
          type="button"
          className="-mt-2.5 grid size-11 shrink-0 place-items-center rounded-full text-zinc-300 hover:bg-white/10"
          onClick={onRefresh}
          aria-label="Aktualisieren"
          title="Aktualisieren"
        >
          <Refresh size={20} />
        </button>
      </div>

      {missing ? (
        <p className="rounded-[22px] bg-zinc-900 px-4 py-6 text-center text-zinc-400">{missing}</p>
      ) : entries.length === 0 || (entries.length === 1 && entries[0].isMe && entries[0].value === 0) ? (
        <p className="rounded-[22px] bg-zinc-900 px-4 py-6 text-center text-zinc-400">{empty}</p>
      ) : (
        <Ranking entries={entries} format={format} />
      )}
    </section>
  )
}

/** avatar colours; white initials stay readable on all of them */
const AVATAR_COLORS = ['#b8325f', '#0a6cd6', '#1d7f91', '#a35f00', '#8236b5', '#34703d', '#c2410c', '#4f46e5']
const MEDAL_COLORS = ['#f5c542', '#d9d9de', '#e2a36b']

function avatarColor(nickname: string): string {
  let hash = 0
  for (const char of nickname) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return AVATAR_COLORS[hash % AVATAR_COLORS.length]
}

/** The first three on a podium with big profile circles, everyone else in a list below. */
function Ranking({ entries, format }: { entries: RankedEntry[]; format: (value: number) => string }) {
  const podium = entries.slice(0, 3).filter((e) => e.value > 0 && e.rank <= 3)
  const rest = entries.slice(podium.length)
  return (
    <div data-testid="leaderboard-list">
      {podium.length > 0 && (
        <ol className="flex items-end justify-center gap-4 pt-4 pb-2 sm:gap-8" aria-label="Die ersten drei">
          {podium.map((e, i) => {
            const first = i === 0
            return (
              <li
                key={`${e.nickname}-${e.isMe}`}
                aria-current={e.isMe ? 'true' : undefined}
                className={`flex w-24 flex-col items-center gap-1.5 text-center sm:w-28 ${
                  i === 0 ? 'order-2' : i === 1 ? 'order-1' : 'order-3'
                }`}
              >
                <span className={`relative ${first ? 'size-24' : 'size-[4.5rem]'}`}>
                  <span
                    className={`grid size-full place-items-center rounded-full font-bold ${first ? 'text-4xl' : 'text-[28px]'} ${
                      e.isMe ? 'ring-[3px] ring-white' : 'ring-2 ring-white/25'
                    } ${first ? 'shadow-[0_0_0_7px_rgb(245_197_66_/_0.2)]' : ''}`}
                    style={{ background: avatarColor(e.nickname) }}
                    aria-hidden="true"
                  >
                    {e.nickname.slice(0, 1).toUpperCase()}
                  </span>
                  <span
                    className="absolute -right-1 -bottom-1 grid size-7 place-items-center rounded-full border-2 border-zinc-950 text-[13px] font-extrabold text-black"
                    style={{ background: MEDAL_COLORS[e.rank - 1] }}
                    aria-label={`Platz ${e.rank}`}
                  >
                    {e.rank}
                  </span>
                </span>
                <span className="mt-1 w-full truncate font-semibold">{e.isMe ? `${e.nickname} (du)` : e.nickname}</span>
                <span className="-mt-1 text-sm font-semibold text-zinc-300 tabular-nums">{format(e.value)}</span>
              </li>
            )
          })}
        </ol>
      )}
      {rest.length > 0 && (
        <ol className="mt-3 space-y-2" aria-label={podium.length > 0 ? 'Weitere Plätze' : 'Plätze'}>
          {rest.map((e) => (
            <li
              key={`${e.nickname}-${e.isMe}`}
              aria-current={e.isMe ? 'true' : undefined}
              className={`flex min-h-14 items-center gap-3 rounded-[20px] px-3 py-2 ${
                e.isMe ? 'border border-accent-400/60 bg-accent-500/20' : 'border border-white/10 bg-white/[0.06]'
              }`}
            >
              <span
                className="w-7 shrink-0 text-center font-bold text-zinc-400 tabular-nums"
                aria-label={`Platz ${e.rank}`}
              >
                {e.rank}
              </span>
              <span
                className="grid size-9 shrink-0 place-items-center rounded-full text-[15px] font-bold"
                style={{ background: avatarColor(e.nickname) }}
                aria-hidden="true"
              >
                {e.nickname.slice(0, 1).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1 truncate font-semibold">
                {e.nickname}
                {e.isMe && <span className="ml-2 text-sm font-medium text-accent-200">(du)</span>}
              </span>
              <span className="shrink-0 font-semibold tabular-nums">{format(e.value)}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

/* ---------------------------------------------------------------------------------------------- */

function MyMembership({ rows, onChanged }: { rows: LeaderboardRow[]; onChanged: () => void }) {
  const { guest, deleteAccount } = useSync()
  const me = rows.find((r) => r.isMe)
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState<'none' | 'leave' | 'delete'>('none')
  const [shared, setShared] = useState(false)

  const saveName = async (e: FormEvent) => {
    e.preventDefault()
    const clean = cleanNickname(name)
    const problem = nicknameProblem(clean)
    if (problem) {
      setError(problem)
      return
    }
    setBusy(true)
    setError(null)
    try {
      await setNickname(clean)
      setEditing(false)
      onChanged()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const act = async (action: 'leave' | 'delete') => {
    setBusy(true)
    setError(null)
    try {
      if (action === 'leave' && !guest) await leaveLeaderboard()
      // a friend's guest account exists only for the leaderboard: leaving deletes it,
      // the learning state stays on the device
      else await deleteAccount(action === 'leave')
      setConfirm('none')
      onChanged()
    } catch (err) {
      setConfirm('none')
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const invite = async () => {
    const url = `${window.location.origin}/bestenliste`
    const text = 'Lern mit mir für die Prüfungen – in der Bestenliste von „Wer wird Ingenieur?“.'
    try {
      if (navigator.share) await navigator.share({ title: 'Wer wird Ingenieur?', text, url })
      else {
        await navigator.clipboard.writeText(`${text} ${url}`)
        setShared(true)
      }
    } catch {
      // closed the share sheet
    }
  }

  return (
    <section className="card mt-6 space-y-4" aria-labelledby="me-title">
      <h2 id="me-title" className="text-lg font-bold">
        Dein Eintrag
      </h2>
      {editing ? (
        <form onSubmit={saveName} className="flex flex-col gap-2 sm:flex-row" noValidate>
          <label htmlFor="new-nickname" className="sr-only">
            Neuer Spitzname
          </label>
          <input
            id="new-nickname"
            autoFocus
            maxLength={NICKNAME_MAX}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputClass}
          />
          <div className="flex gap-2">
            <button type="submit" className="btn-primary" disabled={busy}>
              Speichern
            </button>
            <button type="button" className="btn-secondary" onClick={() => setEditing(false)}>
              Abbrechen
            </button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p>
            Spitzname: <strong data-testid="my-nickname">{me?.nickname}</strong>
          </p>
          <button
            type="button"
            className="btn-secondary min-h-11 px-4 text-sm"
            onClick={() => {
              setName(me?.nickname ?? '')
              setError(null)
              setEditing(true)
            }}
          >
            Ändern
          </button>
        </div>
      )}
      {error && (
        <p
          role="alert"
          className="rounded-2xl border border-red-500/30 bg-red-500/15 px-4 py-3 text-sm font-medium text-red-200"
        >
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-2 border-t border-white/10 pt-4">
        <button type="button" className="btn-secondary min-h-11 px-4 text-sm" onClick={() => void invite()}>
          <Share size={18} /> {shared ? 'Link kopiert' : 'Freunde einladen'}
        </button>
        <button type="button" className="btn-secondary min-h-11 px-4 text-sm" onClick={() => setConfirm('leave')}>
          Austreten
        </button>
        <button
          type="button"
          className="btn min-h-11 rounded-full border border-red-500/40 bg-red-500/10 px-4 text-sm text-red-300 hover:bg-red-500/20"
          onClick={() => setConfirm('delete')}
        >
          Konto löschen
        </button>
      </div>
      <p className="text-xs text-zinc-400">
        Zum Einladen brauchen deine Freunde zusätzlich den Beitrittscode – den gibst du ihnen selbst.
      </p>

      <ConfirmDialog
        open={confirm === 'leave'}
        title="Aus der Bestenliste austreten?"
        confirmLabel={busy ? 'Einen Moment …' : 'Austreten'}
        cancelLabel="Dabeibleiben"
        onCancel={() => setConfirm('none')}
        onConfirm={() => void act('leave')}
      >
        {guest
          ? 'Dein Eintrag und dein Gastkonto werden gelöscht. Dein Lernstand bleibt auf diesem Gerät, und du kannst jederzeit wieder mitmachen.'
          : 'Dein Eintrag verschwindet aus der Bestenliste. Dein Konto und der Sync zwischen deinen Geräten bleiben.'}
      </ConfirmDialog>
      <ConfirmDialog
        open={confirm === 'delete'}
        title="Konto endgültig löschen?"
        variant="danger"
        confirmLabel={busy ? 'Einen Moment …' : 'Endgültig löschen'}
        cancelLabel="Abbrechen"
        onCancel={() => setConfirm('none')}
        onConfirm={() => void act('delete')}
      >
        {guest
          ? 'Dein Eintrag, dein Gastkonto und dein gesamter Lernstand werden gelöscht – auf dem Server und auf diesem Gerät. Das lässt sich nicht rückgängig machen.'
          : 'Dein Konto und dein gesamter Lernstand werden gelöscht – auf dem Server und auf diesem Gerät. Auch der Sync mit deinen anderen Geräten endet. Das lässt sich nicht rückgängig machen.'}
      </ConfirmDialog>
    </section>
  )
}

function PrivacyNote() {
  return (
    <details className="mt-6 px-1 text-sm text-zinc-400">
      <summary className="min-h-11 cursor-pointer py-2 font-medium text-zinc-300">Datenschutz</summary>
      <div className="space-y-2 pb-2">
        <p>
          Für die Bestenliste speichert die App deinen Spitznamen und deinen Lernstand (Spielergebnisse und
          Karteikasten) in einer Datenbank in Frankfurt (Supabase). Andere sehen nur deinen Spitznamen, deine Punkte
          dieser Woche, deinen Streak und wie viel Prozent du pro Fach gemeistert hast – nie deinen Lernstand, keine
          E-Mail-Adresse.
        </p>
        <p>
          Wer ohne Konto mitmacht, bekommt ein anonymes Gastkonto ohne E-Mail-Adresse, das nur auf diesem Gerät gilt. Es
          gibt kein Tracking und keine Werbung.
        </p>
        <p>
          Austreten geht jederzeit: Dein Eintrag verschwindet sofort. Ein Gastkonto wird dabei samt seiner Daten auf dem
          Server gelöscht, dein Spielstand auf diesem Gerät bleibt. „Konto löschen“ löscht alles – auf dem Server und
          auf diesem Gerät.
        </p>
      </div>
    </details>
  )
}
