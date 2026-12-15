import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { ConfirmDialog } from '../components/ConfirmDialog.tsx'
import { ChevronLeft, CloudCheck, CloudOff, Refresh } from '../components/icons.tsx'
import { formatDateTime, pluralize } from '../lib/format.ts'
import { useSync } from '../sync/useSync.ts'

/** Seconds before another code may be requested. */
const RESEND_AFTER_S = 60

export function SyncPage() {
  const sync = useSync()
  const active = ['syncing', 'synced', 'offline', 'error'].includes(sync.status)
  // the email is stored once an account is attached to this device
  const signedIn = active && sync.email !== null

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
  const { requestCode, verifyCode } = useSync()
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sentAt, setSentAt] = useState(0)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (step !== 'code') return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [step])
  const wait = Math.max(0, RESEND_AFTER_S - Math.floor((now - sentAt) / 1000))

  const send = async (e?: FormEvent) => {
    e?.preventDefault()
    const address = email.trim()
    if (!/^\S+@\S+\.\S+$/.test(address)) {
      setError('Bitte gib eine gültige E-Mail-Adresse ein.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await requestCode(address)
      setEmail(address)
      setStep('code')
      setCode('')
      setSentAt(Date.now())
      setNow(Date.now())
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const verify = async (e: FormEvent) => {
    e.preventDefault()
    const token = code.replace(/\s/g, '')
    if (!/^\d{6,10}$/.test(token)) {
      setError('Der Code besteht nur aus Ziffern (meist 6), so wie in der E-Mail.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await verifyCode(email, token)
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <section className="card mt-6" aria-labelledby="signin-title">
      <h2 id="signin-title" className="text-lg font-bold">
        Anmelden
      </h2>
      {step === 'email' ? (
        <form onSubmit={send} className="mt-3 space-y-3" noValidate>
          <label htmlFor="email" className="block text-sm font-medium text-slate-600 dark:text-slate-300">
            Deine E-Mail-Adresse
          </label>
          <input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="send"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="min-h-12 w-full rounded-xl border-2 border-slate-300 bg-white px-4 text-lg outline-none focus:border-accent-500 dark:border-slate-700 dark:bg-slate-900"
            placeholder="name@beispiel.de"
          />
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Du bekommst einen Code per E-Mail – ganz ohne Passwort.
          </p>
          <button type="submit" className="btn-primary w-full sm:w-auto" disabled={busy}>
            {busy ? 'Wird gesendet …' : 'Code anfordern'}
          </button>
        </form>
      ) : (
        <form onSubmit={verify} className="mt-3 space-y-3" noValidate>
          <p className="text-slate-600 dark:text-slate-300">
            Wir haben dir einen Code an <strong className="break-all">{email}</strong> geschickt. Schau auch im
            Spam-Ordner nach.
          </p>
          <label htmlFor="code" className="block text-sm font-medium text-slate-600 dark:text-slate-300">
            Code aus der E-Mail
          </label>
          <input
            id="code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={12}
            enterKeyHint="done"
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="min-h-14 w-full rounded-xl border-2 border-slate-300 bg-white px-4 text-center text-3xl font-semibold tracking-[0.4em] tabular-nums outline-none focus:border-accent-500 dark:border-slate-700 dark:bg-slate-900"
            placeholder="123456"
          />
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Beim ersten Anmelden wird dein bisheriger Lernstand von diesem Gerät in dein Konto übernommen.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <button type="submit" className="btn-primary" disabled={busy}>
              {busy ? 'Wird geprüft …' : 'Anmelden'}
            </button>
            <button type="button" className="btn-secondary" disabled={busy || wait > 0} onClick={() => void send()}>
              {wait > 0 ? `Neuer Code in ${wait} s` : 'Neuen Code anfordern'}
            </button>
          </div>
          <button
            type="button"
            className="link-back"
            onClick={() => {
              setStep('email')
              setError(null)
            }}
          >
            Andere E-Mail-Adresse
          </button>
        </form>
      )}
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
  const { status, email, lastSyncAt, pending, error, syncNow, signOut } = useSync()
  const [confirm, setConfirm] = useState<'none' | 'ask' | 'force'>('none')
  const [busy, setBusy] = useState(false)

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
            Angemeldet
          </h2>
          <p className="break-all text-slate-600 dark:text-slate-300">{email}</p>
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
        <button type="button" className="btn-secondary" disabled={busy} onClick={() => setConfirm('ask')}>
          Abmelden
        </button>
      </div>

      <ConfirmDialog
        open={confirm !== 'none'}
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
