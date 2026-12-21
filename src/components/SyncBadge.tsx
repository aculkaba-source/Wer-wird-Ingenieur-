import { Link } from 'react-router'
import { useSync } from '../sync/useSync.ts'
import { Cloud, CloudCheck, CloudOff, Refresh } from './icons.tsx'

/**
 * Sync status as a glass button; leads to the sign-in page. Hidden while sync is not set up.
 * `compact` shows only the icon (the text is its label), except "Anmelden", which stays readable.
 */
export function SyncBadge({ compact = false }: { compact?: boolean }) {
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

  const color = {
    muted: 'text-zinc-200',
    good: 'text-emerald-300',
    bad: 'text-red-300',
    accent: 'text-white',
  }[tone]
  const iconOnly = compact && tone !== 'accent'

  return (
    <Link
      to="/sync"
      aria-label={iconOnly ? text : undefined}
      title={iconOnly ? text : undefined}
      className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full glass-bar text-sm font-semibold transition hover:bg-white/20 ${color} ${
        iconOnly ? 'size-11' : 'px-4'
      }`}
    >
      {icon}
      {!iconOnly && <span>{text}</span>}
    </Link>
  )
}
