import { describe, expect, it } from 'vitest'
import { authErrorMessage, syncErrorMessage } from './messages.ts'

describe('authErrorMessage', () => {
  it('explains missing connection', () => {
    expect(authErrorMessage({ name: 'AuthRetryableFetchError', message: 'Failed to fetch', status: 0 })).toMatch(
      /Keine Verbindung/,
    )
    expect(authErrorMessage(new TypeError('Load failed'))).toMatch(/Keine Verbindung/)
  })

  it('explains a wrong or expired code', () => {
    expect(authErrorMessage({ code: 'otp_expired', message: 'Token has expired or is invalid', status: 403 })).toMatch(
      /falsch oder abgelaufen/,
    )
  })

  it('explains rate limits', () => {
    expect(authErrorMessage({ code: 'over_email_send_rate_limit', status: 429 })).toMatch(/zu viele Codes/)
    expect(authErrorMessage({ message: 'Too many requests', status: 429 })).toMatch(/zu viele Anfragen/)
  })

  it('explains disabled sign-ups', () => {
    expect(authErrorMessage({ code: 'otp_disabled', message: 'Signups not allowed for otp', status: 422 })).toMatch(
      /Registrierungen sind gesperrt/,
    )
    expect(authErrorMessage({ message: 'Signups not allowed for otp', status: 422 })).toMatch(/gesperrt/)
  })

  it('points to the email setup when sending fails', () => {
    expect(authErrorMessage({ code: 'email_address_not_authorized', status: 400 })).toMatch(/E-Mail-Versand/)
    expect(authErrorMessage({ message: 'Error sending magic link email', status: 500 })).toMatch(/Schritt 3/)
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
