import { admin, AuthError, getUser as getIdentityUser, login as identityLogin, recoverPassword, refreshSession, requestPasswordRecovery } from '@netlify/identity'
import { ZodError } from 'zod'
import { getServerConfig } from './config'
import { generateOtp, randomToken, safeEqual, secureHash, signToken, verifyToken } from './crypto'
import { clientContext, csrfCookie, jsonError, jsonSuccess, parseCookies } from './http'
import { sendEmailVerification, sendNewLoginNotification, sendSmsVerification } from './notifications'
import {
  activateSession,
  activateUser,
  audit,
  consumeOtp,
  consumeRateLimit,
  createOtp,
  createPendingUser,
  createSession,
  findActiveOtp,
  findTrustedDevice,
  findUserById,
  findUserForLogin,
  getActiveSession,
  getUserProfile,
  incrementOtpAttempt,
  listActiveSessions,
  markEmailVerified,
  markMobileVerified,
  parseUserAgent,
  recordFailedLogin,
  recordLogin,
  resetFailedLogins,
  revokeSession,
  trustDevice,
} from './repository'
import { activationSchema, loginMfaSchema, loginSchema, otpVerificationSchema, registrationSchema, resendSchema } from './validation'

const genericRegistrationMessage = 'Unable to create the account. Review the information or contact support.'

export async function register(request: Request): Promise<Response> {
  const context = clientContext(request)
  const limit = await consumeRateLimit('register', context.ipHash, 5, 15)
  if (!limit.allowed) return jsonError('RATE_LIMITED', 'Too many requests. Try again later.', 429)
  try {
    const input = registrationSchema.parse(await request.json())
    const user = await createPendingUser(input)
    const challenge = await issueOtp(user.id, 'email')
    const appUrl = getServerConfig().APP_URL || new URL(request.url).origin
    await sendEmailVerification({
      recipient: user.email,
      code: challenge.code,
      verificationUrl: `${appUrl}/register?email_token=${encodeURIComponent(challenge.challengeToken)}`,
      expiresInMinutes: 10,
    })
    await audit({ actorUserId: user.id, action: 'account.registration_started', resourceType: 'user', resourceId: user.id, outcome: 'success', ipHash: context.ipHash })
    return jsonSuccess({
      challengeToken: challenge.challengeToken,
      expiresInSeconds: 600,
      resendInSeconds: 60,
      destination: maskEmail(user.email),
    }, 201)
  } catch (error) {
    if (error instanceof ZodError) return validationError(error)
    await audit({ action: 'account.registration_failed', resourceType: 'user', outcome: 'failure', ipHash: context.ipHash, metadata: { category: 'validation_or_conflict' } })
    return jsonError('REGISTRATION_FAILED', genericRegistrationMessage, 400)
  }
}

export async function verifyEmailOtp(request: Request): Promise<Response> {
  try {
    const input = otpVerificationSchema.parse(await request.json())
    const result = await verifyOtp(input.challengeToken, input.code, 'email')
    if (!result.ok) return result.response
    await markEmailVerified(result.userId)
    const smsChallenge = await issueOtp(result.userId, 'sms')
    const profile = await getUserProfile(result.userId)
    if (!profile) return jsonError('VERIFICATION_FAILED', 'Verification could not be completed.', 400)
    await sendSmsVerification(profile.profile.mobileEncrypted, smsChallenge.code)
    await audit({ actorUserId: result.userId, action: 'verification.email_completed', resourceType: 'user', resourceId: result.userId, outcome: 'success' })
    return jsonSuccess({
      challengeToken: smsChallenge.challengeToken,
      expiresInSeconds: 300,
      resendInSeconds: 60,
      destination: `+63 ••• ••• ${profile.profile.mobileLast4}`,
    })
  } catch (error) {
    if (error instanceof ZodError) return validationError(error)
    return jsonError('VERIFICATION_FAILED', 'Verification could not be completed.', 400)
  }
}

export async function verifyEmailLink(request: Request): Promise<Response> {
  const token = new URL(request.url).searchParams.get('token') || ''
  const payload = verifyToken(token, 'otp_challenge')
  if (!payload || payload.channel !== 'email') return jsonError('INVALID_LINK', 'This verification link is invalid or expired.', 400)
  const otp = await findActiveOtp(secureHash(token))
  if (!otp || otp.expiresAt <= new Date()) return jsonError('INVALID_LINK', 'This verification link is invalid or expired.', 400)
  await consumeOtp(otp.id)
  await markEmailVerified(otp.userId)
  const smsChallenge = await issueOtp(otp.userId, 'sms')
  const profile = await getUserProfile(otp.userId)
  if (!profile) return jsonError('VERIFICATION_FAILED', 'Verification could not be completed.', 400)
  await sendSmsVerification(profile.profile.mobileEncrypted, smsChallenge.code)
  return jsonSuccess({ challengeToken: smsChallenge.challengeToken, expiresInSeconds: 300, resendInSeconds: 60, destination: `+63 ••• ••• ${profile.profile.mobileLast4}` })
}

export async function verifyMobileOtp(request: Request): Promise<Response> {
  try {
    const input = otpVerificationSchema.parse(await request.json())
    const result = await verifyOtp(input.challengeToken, input.code, 'sms')
    if (!result.ok) return result.response
    await markMobileVerified(result.userId)
    const activationToken = signToken({ purpose: 'account_activation', subject: result.userId, expiresAt: Date.now() + 10 * 60_000 })
    await audit({ actorUserId: result.userId, action: 'verification.mobile_completed', resourceType: 'user', resourceId: result.userId, outcome: 'success' })
    return jsonSuccess({ activationToken, expiresInSeconds: 600 })
  } catch (error) {
    if (error instanceof ZodError) return validationError(error)
    return jsonError('VERIFICATION_FAILED', 'Verification could not be completed.', 400)
  }
}

export async function resendOtp(request: Request): Promise<Response> {
  try {
    const input = resendSchema.parse(await request.json())
    const payload = verifyToken(input.challengeToken, 'otp_challenge')
    if (!payload || (payload.channel !== 'email' && payload.channel !== 'sms')) return jsonError('INVALID_CHALLENGE', 'The verification request is invalid or expired.', 400)
    const existing = await findActiveOtp(secureHash(input.challengeToken))
    if (existing && existing.resendAvailableAt > new Date()) {
      return jsonError('RESEND_NOT_READY', 'Please wait before requesting another code.', 429)
    }
    const user = await findUserById(payload.subject)
    const profile = await getUserProfile(payload.subject)
    if (!user || !profile) return jsonError('INVALID_CHALLENGE', 'The verification request is invalid or expired.', 400)
    const challenge = await issueOtp(user.id, payload.channel)
    if (payload.channel === 'email') {
      const appUrl = getServerConfig().APP_URL || new URL(request.url).origin
      await sendEmailVerification({ recipient: user.email, code: challenge.code, verificationUrl: `${appUrl}/register?email_token=${encodeURIComponent(challenge.challengeToken)}`, expiresInMinutes: 10 })
    } else {
      await sendSmsVerification(profile.profile.mobileEncrypted, challenge.code)
    }
    return jsonSuccess({ challengeToken: challenge.challengeToken, expiresInSeconds: payload.channel === 'email' ? 600 : 300, resendInSeconds: 60 })
  } catch (error) {
    if (error instanceof ZodError) return validationError(error)
    return jsonError('RESEND_FAILED', 'A new code could not be sent. Try again later.', 400)
  }
}

export async function activateAccount(request: Request): Promise<Response> {
  try {
    const input = activationSchema.parse(await request.json())
    const payload = verifyToken(input.activationToken, 'account_activation')
    if (!payload) return jsonError('INVALID_ACTIVATION', 'The activation request is invalid or expired.', 400)
    const profile = await getUserProfile(payload.subject)
    if (!profile || profile.user.status !== 'verified' || !profile.verification.emailVerifiedAt || !profile.verification.mobileVerifiedAt) {
      return jsonError('INVALID_ACTIVATION', 'Complete both verification steps before activation.', 400)
    }
    const identityUser = await admin.createUser({
      email: profile.user.email,
      password: input.password,
      data: {
        app_metadata: { roles: [profile.user.role] },
        user_metadata: {
          full_name: [profile.profile.firstName, profile.profile.middleName, profile.profile.lastName].filter(Boolean).join(' '),
          registration_source: 'verified_mfa',
        },
      },
    })
    await activateUser(profile.user.id, identityUser.id)
    await audit({ actorUserId: profile.user.id, action: 'account.activated', resourceType: 'user', resourceId: profile.user.id, outcome: 'success' })
    return jsonSuccess({ status: 'active', message: 'Your account is active. Sign in to continue.' })
  } catch (error) {
    if (error instanceof ZodError) return validationError(error)
    return jsonError('ACTIVATION_FAILED', 'The account could not be activated. Contact support if the issue continues.', 400)
  }
}

export async function login(request: Request): Promise<Response> {
  const context = clientContext(request)
  let attemptedUser: Awaited<ReturnType<typeof findUserForLogin>> | null = null
  try {
    const input = loginSchema.parse(await request.json())
    const limit = await consumeRateLimit('login', `${context.ipHash}:${input.identifier.toLowerCase()}`, 5, 15)
    if (!limit.allowed) return jsonError('LOGIN_BLOCKED', 'Sign-in is temporarily unavailable. Try again later or complete CAPTCHA.', 429)
    const user = await findUserForLogin(input.identifier)
    attemptedUser = user
    if (!user || user.status !== 'active' || (user.lockedUntil && user.lockedUntil > new Date())) {
      await recordLogin({ identifierHash: secureHash(input.identifier.toLowerCase()), successful: false, failureReason: 'invalid_credentials_or_status', ipHash: context.ipHash, userAgent: context.userAgent, location: context.location })
      return jsonError('INVALID_CREDENTIALS', 'Invalid username/email or password.', 401)
    }
    await identityLogin(user.email, input.password)
    await resetFailedLogins(user.id)
    const deviceHash = secureHash(input.deviceFingerprint)
    const trustedToken = parseCookies(request).trusted_device
    const trusted = await findTrustedDevice(user.id, deviceHash, trustedToken ? secureHash(trustedToken) : undefined)
    const session = await createSession({ userId: user.id, status: trusted ? 'active' : 'pending_mfa', deviceHash, ...context })
    await recordLogin({ userId: user.id, identifierHash: secureHash(input.identifier.toLowerCase()), successful: true, newDevice: !trusted, deviceHash, ipHash: context.ipHash, userAgent: context.userAgent, location: context.location })
    if (!trusted) {
      const challenge = await issueOtp(user.id, 'login_mfa', { sessionId: session.id })
      await sendEmailVerification({ recipient: user.email, code: challenge.code, expiresInMinutes: 10 })
      return jsonSuccess({ mfaRequired: true, challengeToken: challenge.challengeToken, destination: maskEmail(user.email), expiresInSeconds: 600, resendInSeconds: 60 })
    }
    const cookie = sessionCookie(user.id, session.id)
    await notifyNewLogin(user.email, context)
    return jsonSuccess({ mfaRequired: false, redirectTo: '/' }, 200, { 'Set-Cookie': cookie })
  } catch (error) {
    if (error instanceof ZodError) return validationError(error)
    if (error instanceof AuthError) {
      if (attemptedUser) await recordFailedLogin(attemptedUser.id)
      return jsonError('INVALID_CREDENTIALS', 'Invalid username/email or password.', 401)
    }
    return jsonError('LOGIN_FAILED', 'Sign-in could not be completed. Try again later.', 400)
  }
}

export async function verifyLoginMfa(request: Request): Promise<Response> {
  try {
    const input = loginMfaSchema.parse(await request.json())
    const result = await verifyOtp(input.challengeToken, input.code, 'login_mfa')
    if (!result.ok) return result.response
    const payload = verifyToken(input.challengeToken, 'otp_challenge')
    const sessionId = typeof payload?.sessionId === 'string' ? payload.sessionId : ''
    if (!sessionId) return jsonError('INVALID_CHALLENGE', 'The sign-in request is invalid or expired.', 400)
    const user = await findUserById(result.userId)
    if (!user) return jsonError('INVALID_CHALLENGE', 'The sign-in request is invalid or expired.', 400)
    await activateSession(sessionId)
    const headers = new Headers({ 'Set-Cookie': sessionCookie(user.id, sessionId) })
    if (input.trustDevice) {
      const session = await getSessionForTrust(sessionId, user.id)
      if (session) {
        const token = randomToken(32)
        await trustDevice({ userId: user.id, deviceHash: session.deviceHash, tokenHash: secureHash(token), userAgent: session.userAgent || '', ipHash: session.ipHash, location: session.location || '' })
        headers.append('Set-Cookie', trustedDeviceCookie(token))
      }
    }
    const context = clientContext(request)
    await notifyNewLogin(user.email, context)
    return jsonSuccess({ redirectTo: '/' }, 200, headers)
  } catch (error) {
    if (error instanceof ZodError) return validationError(error)
    return jsonError('VERIFICATION_FAILED', 'Verification could not be completed.', 400)
  }
}

export async function profile(request: Request): Promise<Response> {
  const auth = await authenticateAppSession(request)
  if (!auth) return jsonError('UNAUTHORIZED', 'Authentication is required.', 401)
  const result = await getUserProfile(auth.userId)
  if (!result) return jsonError('UNAUTHORIZED', 'Authentication is required.', 401)
  const csrf = csrfCookie()
  return jsonSuccess({
    id: result.user.id,
    email: result.user.email,
    username: result.user.username,
    name: [result.profile.firstName, result.profile.middleName, result.profile.lastName].filter(Boolean).join(' '),
    role: result.user.role,
    organization: result.profile.organization,
    position: result.profile.position,
    csrfToken: csrf.token,
  }, 200, { 'Set-Cookie': csrf.header })
}

export async function logout(request: Request): Promise<Response> {
  const auth = await authenticateAppSession(request)
  if (auth) await revokeSession(auth.sessionId, auth.userId)
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  return jsonSuccess({ loggedOut: true }, 200, {
    'Set-Cookie': `app_session=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure}`,
  })
}

export async function sessionsApi(request: Request): Promise<Response> {
  const auth = await authenticateAppSession(request)
  if (!auth) return jsonError('UNAUTHORIZED', 'Authentication is required.', 401)
  if (request.method === 'GET') {
    const rows = await listActiveSessions(auth.userId)
    return jsonSuccess(rows.map((session) => ({ id: session.id, device: parseUserAgent(session.userAgent || ''), location: session.location, lastSeenAt: session.lastSeenAt, expiresAt: session.expiresAt, current: session.id === auth.sessionId })))
  }
  const body = await request.json() as { sessionId?: string }
  if (!body.sessionId) return jsonError('INVALID_REQUEST', 'A session identifier is required.', 400)
  await revokeSession(body.sessionId, auth.userId)
  return jsonSuccess({ revoked: true })
}

export async function forgotPassword(request: Request): Promise<Response> {
  const body = await request.json() as { email?: string }
  const email = body.email?.trim().toLowerCase()
  if (email) {
    try { await requestPasswordRecovery(email) } catch { /* Keep the response indistinguishable. */ }
  }
  return jsonSuccess({ message: 'If an eligible account exists, password reset instructions have been sent.' })
}

export async function resetPassword(request: Request): Promise<Response> {
  const body = await request.json() as { token?: string; password?: string }
  if (!body.token || !body.password) return jsonError('INVALID_REQUEST', 'The password reset request is invalid.', 400)
  try {
    const password = activationSchema.shape.password.parse(body.password)
    await recoverPassword(body.token, password)
    return jsonSuccess({ message: 'Password updated. Sign in with your new password.' })
  } catch {
    return jsonError('RESET_FAILED', 'The reset link is invalid or expired.', 400)
  }
}

export async function refresh(request: Request): Promise<Response> {
  const auth = await authenticateAppSession(request)
  if (!auth) return jsonError('UNAUTHORIZED', 'Authentication is required.', 401)
  try {
    await refreshSession()
    return jsonSuccess({ refreshed: true })
  } catch {
    await revokeSession(auth.sessionId, auth.userId)
    return jsonError('SESSION_EXPIRED', 'Your session has expired. Sign in again.', 401)
  }
}

async function issueOtp(userId: string, channel: 'email' | 'sms' | 'login_mfa', extra: Record<string, unknown> = {}) {
  const code = generateOtp()
  const expiresIn = channel === 'sms' ? 5 * 60_000 : 10 * 60_000
  const challengeToken = signToken({ purpose: 'otp_challenge', subject: userId, channel, expiresAt: Date.now() + expiresIn, ...extra })
  await createOtp({ userId, channel, codeHash: secureHash(`${challengeToken}:${code}`), challengeHash: secureHash(challengeToken), expiresAt: new Date(Date.now() + expiresIn), resendAvailableAt: new Date(Date.now() + 60_000) })
  return { code, challengeToken }
}

async function verifyOtp(challengeToken: string, code: string, channel: 'email' | 'sms' | 'login_mfa') {
  const payload = verifyToken(challengeToken, 'otp_challenge')
  if (!payload || payload.channel !== channel) return { ok: false as const, response: jsonError('INVALID_CHALLENGE', 'The verification request is invalid or expired.', 400) }
  const otp = await findActiveOtp(secureHash(challengeToken))
  if (!otp || otp.expiresAt <= new Date()) return { ok: false as const, response: jsonError('OTP_EXPIRED', 'The code has expired. Request a new code.', 400) }
  if (otp.attempts >= otp.maxAttempts) return { ok: false as const, response: jsonError('OTP_LOCKED', 'Too many unsuccessful attempts. Request a new code.', 429) }
  const valid = safeEqual(secureHash(`${challengeToken}:${code}`), otp.codeHash)
  if (!valid) {
    const finalAttempt = otp.attempts + 1 >= otp.maxAttempts
    await incrementOtpAttempt(otp.id, finalAttempt)
    return { ok: false as const, response: jsonError(finalAttempt ? 'OTP_LOCKED' : 'OTP_INVALID', finalAttempt ? 'Too many unsuccessful attempts. Request a new code.' : 'The code is incorrect. Check the code and try again.', finalAttempt ? 429 : 400) }
  }
  await consumeOtp(otp.id)
  return { ok: true as const, userId: otp.userId }
}

async function authenticateAppSession(request: Request) {
  const token = parseCookies(request).app_session
  if (!token) return null
  const payload = verifyToken(token, 'app_session')
  if (!payload || typeof payload.sessionId !== 'string') return null
  const session = await getActiveSession(payload.sessionId, payload.subject)
  if (!session) return null
  const identityUser = await getIdentityUser()
  const appUser = await findUserById(payload.subject)
  if (!identityUser || !appUser?.identityUserId || identityUser.id !== appUser.identityUserId) return null
  return { userId: payload.subject, sessionId: payload.sessionId }
}

async function getSessionForTrust(sessionId: string, userId: string) {
  return getActiveSession(sessionId, userId)
}

function sessionCookie(userId: string, sessionId: string) {
  const token = signToken({ purpose: 'app_session', subject: userId, sessionId, expiresAt: Date.now() + 8 * 60 * 60_000 })
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  return `app_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=28800${secure}`
}

function trustedDeviceCookie(token: string) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  return `trusted_device=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=2592000${secure}`
}

function validationError(error: ZodError) {
  const fields = Object.fromEntries(error.issues.map((issue) => [String(issue.path[0] || 'form'), issue.message]))
  return jsonError('VALIDATION_FAILED', 'Review the highlighted fields and try again.', 422, fields)
}

function maskEmail(email: string) {
  const [name, domain] = email.split('@')
  if (!name || !domain) return 'your email address'
  return `${name.slice(0, 2)}${'•'.repeat(Math.max(2, name.length - 2))}@${domain}`
}

async function notifyNewLogin(email: string, context: ReturnType<typeof clientContext>) {
  const client = parseUserAgent(context.userAgent)
  try {
    await sendNewLoginNotification({ recipient: email, browser: client.browser, operatingSystem: client.operatingSystem, location: context.location, occurredAt: new Date() })
  } catch {
    // Authentication succeeds even if the secondary notification provider is unavailable.
  }
}
