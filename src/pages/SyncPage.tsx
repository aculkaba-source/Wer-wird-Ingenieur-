import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { ConfirmDialog } from '../components/ConfirmDialog.tsx'
import { ChevronLeft, CloudCheck, CloudOff, Refresh } from '../components/icons.tsx'
import { formatDateTime, pluralize } from '../lib/format.ts'
import { useSync } from '../sync/useSync.ts'

export function SyncPage() {
  const sync = useSync()
  const active = ['syncing', 'synced', 'offline', 'error'].includes(sync.status)
  // the email is stored once an account is attached to this device (guests have none)
  const signedIn = active && (sync.email !== null || sync.guest)

  return (
    <main className="safe-page mx-auto max-w-xl">
      <Link to="/" className="link-back">
        <ChevronLeft size={18} /> Startseite
      </Link>
      <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">Geräte synchronisieren</h1>
      <p className="mt-2 text-slate-600 dark:text-slate-300">
        Mit einer Anmeldung ist dein Lernstand auf iPad, iPhone und PC gleich. Ohne Anmeldung funktioniert die App
        genauso, der Lernstand bleibt dann nur auf diesem Gerät.
      </p>

      {sync.status === 'disabled' && (
        <section className="card mt-6 text-slate-600 dark:text-slate-300">
          <p className="font-semibold text-slate-900 dark:text-slate-100">Der Sync ist noch nicht eingerichtet.</p>
          <p className="mt-2 text-sm">
            Dafür fehlen die Werte <code>VITE_SUPABASE_URL</code> und <code>VITE_SUPABASE_ANON_KEY</code> (siehe README,
            Abschnitt „Login und Sync einrichten“).
          </p>
        </section>
      )}
      {sync.status === 'starting' && (
        <p className="card mt-6 text-slate-500" role="status">
          Anmeldung wird geprüft …
        </p>
      )}
      {active && !signedIn && (
        <section className="card mt-6 text-slate-600 dark:text-slate-300" role="alert">
          <p className="font-semibold text-slate-900 dark:text-slate-100">Der Sync ist gerade nicht erreichbar.</p>
          <p className="mt-2 text-sm">
            {sync.error ?? 'Du bist offline.'} Die App funktioniert trotzdem, dein Lernstand bleibt auf diesem Gerät.
          </p>
          <button type="button" className="btn-secondary mt-4" onClick={() => window.location.reload()}>
            Erneut versuchen
          </button>
        </section>
      )}
      {sync.status === 'signedOut' && <SignInForm />}
      {signedIn && <SignedIn />}
    </main>
  )
}

function SignInForm() {
  const { signIn } = useSync()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const address = email.trim()
    if (!/^\S+@\S+\.\S+$/.test(address)) {
      setError('Bitte gib eine gültige E-Mail-Adresse ein.')
      return
    }
    if (!password) {
      setError('Bitte gib dein Passwort ein.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await signIn(address, password)
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  const inputClass =
    'min-h-12 w-full rounded-xl border-2 border-slate-300 bg-white px-4 text-lg outline-none focus:border-accent-500 dark:border-slate-700 dark:bg-slate-900'

  return (
    <section className="card mt-6" aria-labelledby="signin-title">
      <h2 id="signin-title" className="text-lg font-bold">
        Anmelden
      </h2>
      <form onSubmit={submit} className="mt-3 space-y-3" noValidate>
        <div className="space-y-1">
          <label htmlFor="email" className="block text-sm font-medium text-slate-600 dark:text-slate-300">
            E-Mail-Adresse
          </label>
          <input
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="next"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
            placeholder="name@beispiel.de"
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="password" className="block text-sm font-medium text-slate-600 dark:text-slate-300">
            Passwort
          </label>
          <div className="flex gap-2">
            <input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="go"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputClass}
            />
            <button
              type="button"
              className="btn-secondary shrink-0 px-4"
              aria-pressed={showPassword}
              onClick={() => setShowPassword((v) => !v)}
            >
              {showPassword ? 'Verbergen' : 'Anzeigen'}
            </button>
          </div>
        </div>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Dein Konto legst du einmal in Supabase an (README, „Login und Sync einrichten“). Beim ersten Anmelden auf
          einem Gerät wird der bisherige Lernstand dieses Geräts in dein Konto übernommen.
        </p>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Kein Konto? In der{' '}
          <Link to="/bestenliste" className="font-medium text-accent-700 underline dark:text-accent-300">
            Bestenliste
          </Link>{' '}
          kannst du auch ohne Anmeldung mitmachen.
        </p>
        <button type="submit" className="btn-primary w-full sm:w-auto" disabled={busy}>
          {busy ? 'Wird angemeldet …' : 'Anmelden'}
        </button>
      </form>
      {error && (
        <p
          role="alert"
          className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:bg-red-950 dark:text-red-200"
        >
          {error}
        </p>
      )}
    </section>
  )
}

function SignedIn() {
  const { status, email, guest, lastSyncAt, pending, error, syncNow, signOut, deleteAccount } = useSync()
  const [confirm, setConfirm] = useState<'none' | 'ask' | 'force' | 'delete'>('none')
  const [busy, setBusy] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const statusText =
    status === 'syncing'
      ? 'Wird synchronisiert …'
      : status === 'offline'
        ? 'Gerade offline – deine Änderungen werden hochgeladen, sobald du wieder online bist.'
        : status === 'error'
          ? error
          : pending > 0
            ? `${pluralize(pending, 'Änderung wird', 'Änderungen werden')} gleich hochgeladen.`
            : 'Alles synchronisiert.'

  const doSignOut = async (force: boolean) => {
    setBusy(true)
    const done = await signOut(force).catch(() => false)
    setBusy(false)
    setConfirm(done ? 'none' : 'force')
  }

  const doDelete = async () => {
    setBusy(true)
    setDeleteError(null)
    try {
      await deleteAccount(false)
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : 'Das Konto konnte nicht gelöscht werden.')
      setBusy(false)
      setConfirm('none')
    }
  }

  return (
    <section className="card mt-6 space-y-4" aria-labelledby="account-title">
      <div className="flex items-start gap-3">
        {status === 'syncing' ? (
          <Refresh size={28} className="mt-0.5 shrink-0 animate-spin text-slate-500" />
        ) : status === 'synced' ? (
          <CloudCheck size={28} className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
        ) : (
          <CloudOff
            size={28}
            className={`mt-0.5 shrink-0 ${status === 'error' ? 'text-red-600 dark:text-red-400' : 'text-slate-500'}`}
          />
        )}
        <div className="min-w-0">
          <h2 id="account-title" className="text-lg font-bold">
            {guest ? 'Gastkonto' : 'Angemeldet'}
          </h2>
          {guest ? (
            <p className="text-slate-600 dark:text-slate-300">
              Du spielst als Gast in der Bestenliste mit. Dein Lernstand wird in deinem Gastkonto gesichert – es gilt
              nur für diese App auf diesem Gerät.
            </p>
          ) : (
            <p className="break-all text-slate-600 dark:text-slate-300">{email}</p>
          )}
        </div>
      </div>
      <div className="rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/60" aria-live="polite">
        <p className={status === 'error' ? 'font-medium text-red-700 dark:text-red-300' : ''}>{statusText}</p>
        {lastSyncAt && (
          <p className="mt-1 text-slate-500 dark:text-slate-400">
            Zuletzt synchronisiert: {formatDateTime(lastSyncAt)}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <button type="button" className="btn-primary" disabled={status === 'syncing'} onClick={() => void syncNow()}>
          Jetzt synchronisieren
        </button>
        {guest ? (
          // a guest cannot sign in again: leaving and deleting live in the leaderboard
          <Link to="/bestenliste" className="btn-secondary">
            Zur Bestenliste
          </Link>
        ) : (
          <button type="button" className="btn-secondary" disabled={busy} onClick={() => setConfirm('ask')}>
            Abmelden
          </button>
        )}
      </div>

      {!guest && (
        <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
          <button
            type="button"
            className="-ml-2 min-h-11 rounded-lg px-2 text-sm font-medium text-red-700 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950/40"
            disabled={busy}
            onClick={() => setConfirm('delete')}
          >
            Konto löschen …
          </button>
          {deleteError && (
            <p role="alert" className="mt-1 text-sm text-red-700 dark:text-red-300">
              {deleteError}
            </p>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirm === 'delete'}
        variant="danger"
        title="Konto endgültig löschen?"
        confirmLabel={busy ? 'Einen Moment …' : 'Endgültig löschen'}
        onCancel={() => setConfirm('none')}
        onConfirm={() => void doDelete()}
      >
        Dein Konto, dein Eintrag in der Bestenliste und dein gesamter Lernstand werden gelöscht – auf dem Server und auf
        diesem Gerät. Das lässt sich nicht rückgängig machen. Ein neues Konto mit E-Mail-Adresse lässt sich nur im
        Supabase-Dashboard anlegen.
      </ConfirmDialog>

      <ConfirmDialog
        open={confirm === 'ask' || confirm === 'force'}
        title={confirm === 'force' ? 'Nicht alles ist hochgeladen' : 'Abmelden?'}
        confirmLabel={busy ? 'Einen Moment …' : confirm === 'force' ? 'Trotzdem abmelden' : 'Abmelden'}
        cancelLabel="Angemeldet bleiben"
        onCancel={() => setConfirm('none')}
        onConfirm={() => void doSignOut(confirm === 'force')}
      >
        {confirm === 'force'
          ? `${pluralize(pending, 'Änderung konnte', 'Änderungen konnten')} nicht hochgeladen werden (keine Verbindung?). Wenn du dich jetzt abmeldest, gehen sie verloren.`
          : 'Dein Lernstand bleibt in deinem Konto gespeichert und wird von diesem Gerät entfernt. Sobald du dich wieder anmeldest, ist er zurück.'}
      </ConfirmDialog>
    </section>
  )
}
