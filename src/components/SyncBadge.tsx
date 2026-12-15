import { Link } from 'react-router'
import { useSync } from '../sync/useSync.ts'
import { Cloud, CloudCheck, CloudOff, Refresh } from './icons.tsx'

/** Small sync status on the home page; leads to the sign-in page. Hidden while sync is not set up. */
export function SyncBadge() {
  const { status, pending } = useSync()
  if (status === 'disabled') return null

  const { icon, text, tone } = (() => {
    switch (status) {
      case 'starting':
      case 'syncing':
        return { icon: <Refresh size={18} className="animate-spin" />, text: 'Wird synchronisiert …', tone: 'muted' }
      case 'synced':
        return pending > 0
          ? { icon: <Cloud size={18} />, text: 'Wird gleich hochgeladen', tone: 'muted' }
          : { icon: <CloudCheck size={18} />, text: 'Synchronisiert', tone: 'good' }
      case 'offline':
        return { icon: <CloudOff size={18} />, text: 'Offline', tone: 'muted' }
      case 'error':
        return { icon: <CloudOff size={18} />, text: 'Sync-Fehler', tone: 'bad' }
      default:
        return { icon: <Cloud size={18} />, text: 'Anmelden', tone: 'accent' }
    }
  })()

  const colors = {
    muted: 'text-slate-600 dark:text-slate-300',
    good: 'text-emerald-700 dark:text-emerald-300',
    bad: 'text-red-700 dark:text-red-300',
    accent: 'text-accent-700 dark:text-accent-300',
  }[tone]

  return (
    <Link
      to="/sync"
      className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-sm font-medium shadow-sm transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800 ${colors}`}
    >
      {icon}
      <span>{text}</span>
    </Link>
  )
}
