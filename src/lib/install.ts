/** Is the app installed on the home screen, and how can it be installed? */

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let deferredPrompt: BeforeInstallPromptEvent | null = null
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

if (typeof window !== 'undefined') {
  // Chrome and Edge (PC, Android) offer their own install dialog; keep the event for our button
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferredPrompt = e as BeforeInstallPromptEvent
    notify()
  })
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    notify()
  })
}

export function subscribeInstall(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Started from the home screen (iPad, iPhone) or as an installed app (PC). */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false
  const nav = navigator as Navigator & { standalone?: boolean }
  return nav.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches === true
}

/** Safari on iPad and iPhone: installing works only by hand via the share menu. */
export function isIosBrowser(): boolean {
  if (typeof navigator === 'undefined') return false
  // navigator.standalone only exists in WebKit on iOS and iPadOS
  return 'standalone' in navigator && (navigator as Navigator & { standalone?: boolean }).standalone === false
}

export type InstallMode = 'installed' | 'ios' | 'prompt' | 'none'

export function installMode(): InstallMode {
  if (isStandalone()) return 'installed'
  if (isIosBrowser()) return 'ios'
  if (deferredPrompt) return 'prompt'
  return 'none'
}

/** Opens the browser's own install dialog (Chrome, Edge). */
export async function promptInstall(): Promise<boolean> {
  const e = deferredPrompt
  if (!e) return false
  await e.prompt()
  const choice = await e.userChoice
  deferredPrompt = null
  notify()
  return choice.outcome === 'accepted'
}
