import { describe, expect, it } from 'vitest'
import { authErrorMessage, syncErrorMessage } from './messages.ts'

describe('authErrorMessage', () => {
  it('explains missing connection', () => {
    expect(authErrorMessage({ name: 'AuthRetryableFetchError', message: 'Failed to fetch', status: 0 })).toMatch(
      /Keine Verbindung/,
    )
    expect(authErrorMessage(new TypeError('Load failed'))).toMatch(/Keine Verbindung/)
  })

  it('explains a wrong e-mail address or password', () => {
    expect(authErrorMessage({ code: 'invalid_credentials', message: 'Invalid login credentials', status: 400 })).toBe(
      'E-Mail-Adresse oder Passwort stimmt nicht.',
    )
    expect(authErrorMessage({ message: 'Invalid login credentials', status: 400 })).toBe(
      'E-Mail-Adresse oder Passwort stimmt nicht.',
    )
  })

  it('points to the setup when the account is not confirmed', () => {
    expect(authErrorMessage({ code: 'email_not_confirmed', message: 'Email not confirmed', status: 400 })).toMatch(
      /Auto Confirm User/,
    )
  })

  it('explains rate limits', () => {
    expect(authErrorMessage({ code: 'over_request_rate_limit', status: 429 })).toMatch(/Zu viele Versuche/)
    expect(authErrorMessage({ message: 'Too many requests', status: 429 })).toMatch(/Zu viele Versuche/)
  })

  it('falls back to the original message', () => {
    expect(authErrorMessage({ message: 'Something else' })).toBe('Anmeldung fehlgeschlagen: Something else')
    expect(authErrorMessage('kaputt')).toBe('Anmeldung fehlgeschlagen: kaputt')
  })
})

describe('syncErrorMessage', () => {
  it('includes the reason', () => {
    expect(syncErrorMessage(new Error('permission denied'))).toBe('Synchronisieren fehlgeschlagen: permission denied')
  })
})
