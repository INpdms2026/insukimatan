import { z } from 'zod'

const cleanText = (label: string, min = 1, max = 100) =>
  z.string().trim().min(min, `${label} is required.`).max(max, `${label} is too long.`)

export const passwordSchema = z
  .string()
  .min(12, 'Password must contain at least 12 characters.')
  .max(128, 'Password must not exceed 128 characters.')
  .regex(/[a-z]/, 'Password must include a lowercase letter.')
  .regex(/[A-Z]/, 'Password must include an uppercase letter.')
  .regex(/[0-9]/, 'Password must include a number.')
  .regex(/[^A-Za-z0-9]/, 'Password must include a special character.')

export const registrationSchema = z
  .object({
    firstName: cleanText('First name', 1, 80),
    middleName: z.string().trim().max(80).optional().default(''),
    lastName: cleanText('Last name', 1, 80),
    username: z
      .string()
      .trim()
      .toLowerCase()
      .min(4, 'Username must contain at least 4 characters.')
      .max(32)
      .regex(/^[a-z0-9][a-z0-9._-]*$/, 'Use letters, numbers, periods, underscores, or hyphens.'),
    email: z.string().trim().toLowerCase().email('Enter a valid email address.').max(254),
    mobile: z.string().trim().regex(/^\+63\d{10}$/, 'Use the Philippine format +63XXXXXXXXXX.'),
    organization: cleanText('Organization or agency', 2, 160),
    position: cleanText('Position or role', 2, 120),
    password: passwordSchema,
    confirmPassword: z.string(),
    termsAccepted: z.literal(true, { error: 'Accept the Terms and Conditions to continue.' }),
    privacyConsent: z.literal(true, { error: 'Privacy Policy consent is required.' }),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  })

export const otpVerificationSchema = z.object({
  challengeToken: z.string().min(20),
  code: z.string().regex(/^\d{6}$/, 'Enter the six-digit verification code.'),
})

export const resendSchema = z.object({
  challengeToken: z.string().min(20),
})

export const activationSchema = z.object({
  activationToken: z.string().min(20),
  password: passwordSchema,
})

export const loginSchema = z.object({
  identifier: z.string().trim().min(1).max(254),
  password: z.string().min(1).max(128),
  deviceFingerprint: z.string().min(16).max(256),
})

export const loginMfaSchema = otpVerificationSchema.extend({
  trustDevice: z.boolean().default(false),
})

export type RegistrationInput = z.infer<typeof registrationSchema>
