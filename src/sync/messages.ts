// Checked by shape instead of importing the error classes, so the Supabase library is only
// loaded when sync is actually used.
interface ErrorLike {
  name?: string
  code?: string
  message?: string
  status?: number
}

/** German text for problems while signing in. */
export function authErrorMessage(error: unknown): string {
  const e = (typeof error === 'object' && error !== null ? error : { message: String(error) }) as ErrorLike
  if (
    e.name === 'AuthRetryableFetchError' ||
    e.name === 'TypeError' ||
    /failed to fetch|load failed|network/i.test(e.message ?? '')
  ) {
    return 'Keine Verbindung zum Server. Bist du online?'
  }
  switch (e.code) {
    case 'invalid_credentials':
      return 'E-Mail-Adresse oder Passwort stimmt nicht.'
    case 'email_not_confirmed':
      return 'Das Konto ist noch nicht bestätigt. Lege es in Supabase mit dem Haken „Auto Confirm User“ an (README, Schritt 3).'
    case 'user_banned':
      return 'Dieses Konto ist gesperrt.'
    case 'email_address_invalid':
      return 'Bitte prüfe die E-Mail-Adresse.'
    case 'over_request_rate_limit':
      return 'Zu viele Versuche. Warte ein paar Minuten und versuche es dann noch einmal.'
  }
  if (/invalid login credentials/i.test(e.message ?? '')) return 'E-Mail-Adresse oder Passwort stimmt nicht.'
  if (e.status === 429) return 'Zu viele Versuche. Warte ein paar Minuten und versuche es dann noch einmal.'
  return `Anmeldung fehlgeschlagen: ${e.message ?? 'unbekannter Fehler'}`
}

/** German text for a failed sync. */
export function syncErrorMessage(error: unknown): string {
  const e = (typeof error === 'object' && error !== null ? error : { message: String(error) }) as ErrorLike
  return `Synchronisieren fehlgeschlagen: ${e.message ?? 'unbekannter Fehler'}`
}
