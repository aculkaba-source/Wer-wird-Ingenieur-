// Checked by shape instead of importing the error classes, so the Supabase library is only
// loaded when sync is actually used.
interface ErrorLike {
  name?: string
  code?: string
  message?: string
  status?: number
}

const NO_SIGNUP = 'Mit dieser E-Mail-Adresse ist keine Anmeldung möglich (neue Registrierungen sind gesperrt).'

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
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Gerade wurden zu viele Codes angefordert. Warte ein paar Minuten und versuche es dann noch einmal.'
    case 'otp_expired':
      return 'Der Code ist falsch oder abgelaufen. Prüfe ihn oder fordere einen neuen an.'
    case 'signup_disabled':
    case 'otp_disabled':
    case 'user_not_found':
      return NO_SIGNUP
    case 'email_address_not_authorized':
      return 'An diese Adresse darf Supabase noch keine E-Mails schicken. Der eigene E-Mail-Versand fehlt (README, „Login und Sync einrichten“, Schritt 3).'
    case 'email_address_invalid':
      return 'Bitte prüfe die E-Mail-Adresse.'
  }
  if (/signups not allowed/i.test(e.message ?? '')) return NO_SIGNUP
  if (/error sending/i.test(e.message ?? '')) {
    return 'Die E-Mail mit dem Code konnte nicht verschickt werden. Prüfe den E-Mail-Versand in Supabase (README, „Login und Sync einrichten“, Schritt 3).'
  }
  if (e.status === 429) return 'Gerade wurden zu viele Anfragen gestellt. Warte ein paar Minuten.'
  return `Anmeldung fehlgeschlagen: ${e.message ?? 'unbekannter Fehler'}`
}

/** German text for a failed sync. */
export function syncErrorMessage(error: unknown): string {
  const e = (typeof error === 'object' && error !== null ? error : { message: String(error) }) as ErrorLike
  return `Synchronisieren fehlgeschlagen: ${e.message ?? 'unbekannter Fehler'}`
}
