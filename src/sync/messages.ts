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
  // a friend's guest account that is no longer in the leaderboard may not store anything
  if (/row-level security|42501/.test(e.message ?? '')) {
    return 'Dein Lernstand kann gerade nicht gesichert werden: Du bist nicht (mehr) in der Bestenliste. Tritt dort wieder bei.'
  }
  return `Synchronisieren fehlgeschlagen: ${e.message ?? 'unbekannter Fehler'}`
}

const LEADERBOARD_MESSAGES: Record<string, string> = {
  invalid_code: 'Der Beitrittscode stimmt nicht. Frag nach dem richtigen Code.',
  nickname_taken: 'Diesen Spitznamen gibt es schon. Wähle bitte einen anderen.',
  invalid_nickname: 'Der Spitzname ist ungültig: 2 bis 20 Zeichen, Buchstaben, Ziffern, Leerzeichen sowie . _ und -.',
  not_configured: 'Die Bestenliste ist noch nicht eingerichtet: Es gibt noch keinen Beitrittscode.',
  not_member: 'Du bist nicht in der Bestenliste.',
  not_signed_in: 'Bitte melde dich zuerst an.',
}

/** German text for problems with the leaderboard (joining, loading, nickname, deleting). */
export function leaderboardErrorMessage(error: unknown): string {
  const e = (typeof error === 'object' && error !== null ? error : { message: String(error) }) as ErrorLike
  const message = e.message ?? ''
  if (LEADERBOARD_MESSAGES[message]) return LEADERBOARD_MESSAGES[message]
  if (e.name === 'TypeError' || /failed to fetch|load failed|network/i.test(message)) {
    return 'Keine Verbindung zum Server. Bist du online?'
  }
  // the database functions of phase 6 are missing (migration not run yet)
  if (e.code === 'PGRST202' || /could not find the function/i.test(message)) {
    return 'Die Bestenliste ist auf dem Server noch nicht eingerichtet.'
  }
  if (
    e.code === 'anonymous_provider_disabled' ||
    e.code === 'signup_disabled' ||
    /anonymous sign-ins are disabled|signups not allowed/i.test(message)
  ) {
    return 'Mitmachen ist gerade nicht möglich: Neue Spieler sind auf dem Server noch nicht freigeschaltet.'
  }
  if (e.code === 'over_request_rate_limit' || e.status === 429) {
    return 'Zu viele Versuche. Warte ein paar Minuten und versuche es dann noch einmal.'
  }
  return `Das hat nicht geklappt: ${message || 'unbekannter Fehler'}`
}
