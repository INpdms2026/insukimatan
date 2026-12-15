import { describe, expect, it } from 'vitest'
import { passwordSchema, registrationSchema } from './validation'

describe('authentication validation', () => {
  it('accepts a strong password', () => {
    expect(passwordSchema.safeParse('SecurePass!2026').success).toBe(true)
  })

  it('rejects passwords missing required character classes', () => {
    expect(passwordSchema.safeParse('onlylowercase').success).toBe(false)
    expect(passwordSchema.safeParse('NO-LOWERCASE-2026!').success).toBe(false)
    expect(passwordSchema.safeParse('NoNumbersHere!').success).toBe(false)
  })

  it('requires Philippine E.164 mobile numbers and matching passwords', () => {
    const result = registrationSchema.safeParse({
      firstName: 'Maria',
      middleName: '',
      lastName: 'Castro',
      username: 'maria.castro',
      email: 'maria@example.gov.ph',
      mobile: '09171234567',
      organization: 'Provincial Government',
      position: 'Program Officer',
      password: 'SecurePass!2026',
      confirmPassword: 'DifferentPass!2026',
      termsAccepted: true,
      privacyConsent: true,
    })
    expect(result.success).toBe(false)
  })
})
