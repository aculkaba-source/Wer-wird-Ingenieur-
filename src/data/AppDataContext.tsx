import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { AppDataContext } from './useAppData.ts'
import { loadAppData, type AppData } from './loader.ts'

type State = { status: 'loading' } | { status: 'ready'; data: AppData } | { status: 'error'; message: string }

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    loadAppData().then(
      (data) => !cancelled && setState({ status: 'ready', data }),
      (e: unknown) => !cancelled && setState({ status: 'error', message: e instanceof Error ? e.message : String(e) }),
    )
    return () => {
      cancelled = true
    }
  }, [attempt])

  const reload = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((a) => a + 1)
  }, [])

  if (state.status === 'loading') {
    return (
      <div className="flex min-h-dvh items-center justify-center text-slate-500" role="status">
        Fragen werden geladen …
      </div>
    )
  }
  if (state.status === 'error') {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-lg font-semibold">Die Fächer konnten nicht geladen werden.</p>
        <p className="text-slate-600 dark:text-slate-400">{state.message}</p>
        <button type="button" className="btn-primary" onClick={reload}>
          Erneut versuchen
        </button>
      </div>
    )
  }
  return <AppDataContext value={{ data: state.data, reload }}>{children}</AppDataContext>
}
