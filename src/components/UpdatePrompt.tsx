import { useEffect } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { warmDataCache } from '../data/loader.ts'
import { Refresh } from './icons.tsx'

/** How often a long-running app (iPad home screen) asks the server for a new version. */
const CHECK_EVERY_MS = 60 * 60 * 1000
/** When the app comes back to the foreground, check again if the last check is this old. */
const CHECK_ON_RETURN_MS = 15 * 60 * 1000
const OFFLINE_READY_MS = 5000

/**
 * Registers the service worker (offline mode) and shows a banner when a new version is available.
 * The new version only takes over after a tap on "Aktualisieren" or the next start of the app,
 * so a running game is never reloaded.
 */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (!registration) return
      let lastCheck = Date.now()
      const check = (minAge: number) => {
        if (document.visibilityState !== 'visible' || !navigator.onLine) return
        if (Date.now() - lastCheck < minAge) return
        lastCheck = Date.now()
        registration.update().catch(() => {})
      }
      setInterval(() => check(0), CHECK_EVERY_MS)
      document.addEventListener('visibilitychange', () => check(CHECK_ON_RETURN_MS))
    },
    onRegisterError(error) {
      console.warn('Service Worker konnte nicht registriert werden', error)
    },
  })

  useEffect(() => {
    if (!offlineReady) return
    // first installation: put the question files into the offline cache as well
    warmDataCache().catch((e: unknown) => console.warn('Fragen konnten nicht für offline gespeichert werden', e))
    const t = setTimeout(() => setOfflineReady(false), OFFLINE_READY_MS)
    return () => clearTimeout(t)
  }, [offlineReady, setOfflineReady])

  if (needRefresh) {
    return (
      <div className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div
          role="alert"
          className="pointer-events-auto flex w-full max-w-md animate-pop flex-wrap items-center gap-3 rounded-2xl border border-accent-200 bg-white/95 px-4 py-3 shadow-xl backdrop-blur dark:border-accent-800 dark:bg-slate-900/95"
        >
          <Refresh size={22} className="shrink-0 text-accent-600 dark:text-accent-300" />
          <p className="min-w-0 flex-1 text-sm">
            <span className="block font-semibold">Neue Version verfügbar</span>
            <span className="text-slate-500 dark:text-slate-400">
              Laufende Runden gehen beim Aktualisieren verloren.
            </span>
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              className="btn min-h-11 px-3 text-sm text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              onClick={() => setNeedRefresh(false)}
            >
              Später
            </button>
            <button
              type="button"
              className="btn-primary min-h-11 px-4 text-sm"
              onClick={() => void updateServiceWorker()}
            >
              Aktualisieren
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (offlineReady) {
    return (
      <div className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <p
          role="status"
          className="animate-pop rounded-full border border-emerald-200 bg-white/95 px-4 py-2 text-sm font-medium text-emerald-800 shadow-lg dark:border-emerald-800 dark:bg-slate-900/95 dark:text-emerald-200"
        >
          Die App funktioniert jetzt auch offline.
        </p>
      </div>
    )
  }

  return null
}
