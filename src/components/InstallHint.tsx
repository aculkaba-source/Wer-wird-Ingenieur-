import { useState, useSyncExternalStore } from 'react'
import { installMode, promptInstall, subscribeInstall } from '../lib/install.ts'
import { useSync } from '../sync/useSync.ts'
import { Cross, Download, Share } from './icons.tsx'

const HIDDEN_KEY = 'wer-wird-ingenieur:install-hint'

function readHidden(): boolean {
  try {
    return localStorage.getItem(HIDDEN_KEY) === 'hidden'
  } catch {
    return false
  }
}

/** Card on the start page: how to put the app on the home screen (until installed or hidden). */
export function InstallHint() {
  const mode = useSyncExternalStore(subscribeInstall, installMode, () => 'none' as const)
  const [hidden, setHidden] = useState(readHidden)
  const { guest } = useSync()

  if (hidden || mode === 'installed' || mode === 'none') return null

  const hide = () => {
    setHidden(true)
    try {
      localStorage.setItem(HIDDEN_KEY, 'hidden')
    } catch {
      // ignore: the hint comes back next time
    }
  }

  return (
    <section className="card relative mt-4 flex animate-fade-up gap-4 pr-14" aria-label="App installieren">
      <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-50 text-accent-700 dark:bg-accent-950 dark:text-accent-300">
        {mode === 'ios' ? <Share size={22} /> : <Download size={22} />}
      </div>
      <div className="min-w-0 space-y-1 text-sm">
        <h2 className="text-base font-semibold">Als App auf den Home-Bildschirm</h2>
        {mode === 'ios' ? (
          <p className="text-slate-600 dark:text-slate-300">
            Tippe in Safari auf <strong>Teilen</strong> <Share size={14} className="inline align-[-2px]" /> und dann auf{' '}
            <strong>„Zum Home-Bildschirm“</strong>. Die App startet dann im Vollbild und funktioniert auch offline.{' '}
            {guest
              ? 'Achtung: Dein Gastkonto der Bestenliste gilt nur hier in Safari – in der installierten App fängst du neu an.'
              : 'Die installierte App hat einen eigenen Speicher: Mit Konto meldest du dich dort einmal an, dann ist dein Lernstand wieder da.'}
          </p>
        ) : (
          <>
            <p className="text-slate-600 dark:text-slate-300">
              Installiert startet die App in einem eigenen Fenster und funktioniert auch offline.
            </p>
            <button
              type="button"
              className="btn-primary mt-2 min-h-11 px-4 text-sm"
              onClick={() => void promptInstall()}
            >
              <Download size={18} />
              App installieren
            </button>
          </>
        )}
      </div>
      <button
        type="button"
        className="absolute top-3 right-3 grid size-11 place-items-center rounded-full text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
        aria-label="Hinweis ausblenden"
        title="Ausblenden"
        onClick={hide}
      >
        <Cross size={18} />
      </button>
    </section>
  )
}
