import { and, desc, eq, gt, isNull, or } from 'drizzle-orm'
import { db } from '../../../db'
import {
  auditLogs,
  loginHistory,
  otpCodes,
  rateLimits,
  sessions,
  trustedDevices,
  userProfiles,
  users,
  userVerifications,
} from '../../../db/schema'
import type { RegistrationInput } from './validation'
import { encrypt, secureHash } from './crypto'

export async function createPendingUser(input: RegistrationInput) {
  const now = new Date()
  return db.transaction(async (transaction) => {
    const [user] = await transaction
      .insert(users)
      .values({
        username: input.username,
        email: input.email,
        mobileHash: secureHash(input.mobile),
      })
      .returning()
    if (!user) throw new Error('User creation failed')
    await transaction.insert(userProfiles).values({
      userId: user.id,
      firstName: input.firstName,
      middleName: input.middleName || null,
      lastName: input.lastName,
      organization: input.organization,
      position: input.position,
      mobileEncrypted: encrypt(input.mobile),
      mobileLast4: input.mobile.slice(-4),
      privacyConsentAt: now,
      termsAcceptedAt: now,
    })
    await transaction.insert(userVerifications).values({ userId: user.id })
    return user
  })
}

export async function findUserById(userId: string) {
  return (await db.select().from(users).where(eq(users.id, userId)).limit(1))[0] || null
}

export async function findUserForLogin(identifier: string) {
  const normalized = identifier.trim().toLowerCase()
  return (
    await db
      .select()
      .from(users)
      .where(or(eq(users.email, normalized), eq(users.username, normalized)))
      .limit(1)
  )[0] || null
}

export async function recordFailedLogin(userId: string) {
  const user = await findUserById(userId)
  if (!user) return
  const failedLoginAttempts = user.failedLoginAttempts + 1
  await db
    .update(users)
    .set({
      failedLoginAttempts,
      lockedUntil: failedLoginAttempts >= 5 ? new Date(Date.now() + 15 * 60_000) : null,
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId))
}

export async function resetFailedLogins(userId: string) {
  await db
    .update(users)
    .set({ failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: new Date(), updatedAt: new Date() })
    .where(eq(users.id, userId))
}

export async function findUserByIdentityId(identityUserId: string) {
  return (await db.select().from(users).where(eq(users.identityUserId, identityUserId)).limit(1))[0] || null
}

export async function getUserProfile(userId: string) {
  return (
    await db
      .select({ user: users, profile: userProfiles, verification: userVerifications })
      .from(users)
      .innerJoin(userProfiles, eq(users.id, userProfiles.userId))
      .innerJoin(userVerifications, eq(users.id, userVerifications.userId))
      .where(eq(users.id, userId))
      .limit(1)
  )[0] || null
}

export async function invalidateOtps(userId: string, channel: 'email' | 'sms' | 'login_mfa') {
  await db
    .update(otpCodes)
    .set({ invalidatedAt: new Date() })
    .where(and(eq(otpCodes.userId, userId), eq(otpCodes.channel, channel), isNull(otpCodes.usedAt), isNull(otpCodes.invalidatedAt)))
}

export async function createOtp(input: {
  userId: string
  channel: 'email' | 'sms' | 'login_mfa'
  codeHash: string
  challengeHash: string
  expiresAt: Date
  resendAvailableAt: Date
}) {
  await invalidateOtps(input.userId, input.channel)
  const [otp] = await db.insert(otpCodes).values(input).returning()
  if (!otp) throw new Error('OTP creation failed')
  return otp
}

export async function findActiveOtp(challengeHash: string) {
  return (
    await db
      .select()
      .from(otpCodes)
      .where(and(eq(otpCodes.challengeHash, challengeHash), isNull(otpCodes.usedAt), isNull(otpCodes.invalidatedAt)))
      .orderBy(desc(otpCodes.createdAt))
      .limit(1)
  )[0] || null
}

export async function incrementOtpAttempt(otpId: string, invalidate: boolean) {
  const current = (await db.select().from(otpCodes).where(eq(otpCodes.id, otpId)).limit(1))[0]
  if (!current) return
  await db
    .update(otpCodes)
    .set({ attempts: current.attempts + 1, invalidatedAt: invalidate ? new Date() : null })
    .where(eq(otpCodes.id, otpId))
}

export async function consumeOtp(otpId: string) {
  await db.update(otpCodes).set({ usedAt: new Date(), invalidatedAt: new Date() }).where(eq(otpCodes.id, otpId))
}

export async function markEmailVerified(userId: string) {
  await db.update(userVerifications).set({ emailVerifiedAt: new Date(), updatedAt: new Date() }).where(eq(userVerifications.userId, userId))
}

export async function markMobileVerified(userId: string) {
  const now = new Date()
  await db.transaction(async (transaction) => {
    await transaction.update(userVerifications).set({ mobileVerifiedAt: now, completedAt: now, updatedAt: now }).where(eq(userVerifications.userId, userId))
    await transaction.update(users).set({ status: 'verified', updatedAt: now }).where(eq(users.id, userId))
  })
}

export async function activateUser(userId: string, identityUserId: string) {
  const now = new Date()
  await db.update(users).set({ identityUserId, status: 'active', activatedAt: now, updatedAt: now }).where(eq(users.id, userId))
}

export async function createSession(input: {
  userId: string
  status: 'pending_mfa' | 'active'
  deviceHash: string
  ipHash: string
  userAgent: string
  location: string
}) {
  const [session] = await db
    .insert(sessions)
    .values({ ...input, expiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000) })
    .returning()
  if (!session) throw new Error('Session creation failed')
  return session
}

export async function activateSession(sessionId: string) {
  await db.update(sessions).set({ status: 'active', lastSeenAt: new Date() }).where(eq(sessions.id, sessionId))
}

export async function getActiveSession(sessionId: string, userId: string) {
  return (
    await db
      .select()
      .from(sessions)
      .where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId), eq(sessions.status, 'active'), gt(sessions.expiresAt, new Date()), isNull(sessions.revokedAt)))
      .limit(1)
  )[0] || null
}

export async function revokeSession(sessionId: string, userId: string) {
  await db.update(sessions).set({ status: 'revoked', revokedAt: new Date() }).where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId)))
}

export async function listActiveSessions(userId: string) {
  return db.select().from(sessions).where(and(eq(sessions.userId, userId), eq(sessions.status, 'active'), gt(sessions.expiresAt, new Date()), isNull(sessions.revokedAt))).orderBy(desc(sessions.lastSeenAt))
}

export async function findTrustedDevice(userId: string, deviceHash: string, tokenHash?: string) {
  const conditions = [eq(trustedDevices.userId, userId), eq(trustedDevices.deviceHash, deviceHash), gt(trustedDevices.expiresAt, new Date()), isNull(trustedDevices.revokedAt)]
  if (tokenHash) conditions.push(eq(trustedDevices.tokenHash, tokenHash))
  return (await db.select().from(trustedDevices).where(and(...conditions)).limit(1))[0] || null
}

export async function trustDevice(input: {
  userId: string
  deviceHash: string
  tokenHash: string
  userAgent: string
  ipHash: string
  location: string
}) {
  const parsed = parseUserAgent(input.userAgent)
  await db
    .insert(trustedDevices)
    .values({
      ...input,
      deviceName: `${parsed.browser} on ${parsed.operatingSystem}`,
      browser: parsed.browser,
      operatingSystem: parsed.operatingSystem,
      firstIpHash: input.ipHash,
      lastIpHash: input.ipHash,
      lastLocation: input.location,
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    })
    .onConflictDoUpdate({
      target: [trustedDevices.userId, trustedDevices.deviceHash],
      set: {
        tokenHash: input.tokenHash,
        lastIpHash: input.ipHash,
        lastLocation: input.location,
        lastUsedAt: new Date(),
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        revokedAt: null,
      },
    })
}

export async function recordLogin(input: typeof loginHistory.$inferInsert) {
  await db.insert(loginHistory).values(input)
}

export async function audit(input: typeof auditLogs.$inferInsert) {
  await db.insert(auditLogs).values(input)
}

export async function consumeRateLimit(action: string, identifier: string, maximum: number, windowMinutes: number) {
  const identifierHash = secureHash(identifier)
  const now = new Date()
  const current = (await db.select().from(rateLimits).where(and(eq(rateLimits.action, action), eq(rateLimits.identifierHash, identifierHash))).limit(1))[0]
  if (current?.blockedUntil && current.blockedUntil > now) return { allowed: false, retryAt: current.blockedUntil }
  if (!current || now.getTime() - current.windowStartedAt.getTime() > windowMinutes * 60_000) {
    await db.insert(rateLimits).values({ action, identifierHash, attempts: 1, windowStartedAt: now, updatedAt: now }).onConflictDoUpdate({
      target: [rateLimits.action, rateLimits.identifierHash],
      set: { attempts: 1, windowStartedAt: now, blockedUntil: null, updatedAt: now },
    })
    return { allowed: true }
  }
  const attempts = current.attempts + 1
  const blockedUntil = attempts > maximum ? new Date(now.getTime() + windowMinutes * 60_000) : null
  await db.update(rateLimits).set({ attempts, blockedUntil, updatedAt: now }).where(eq(rateLimits.id, current.id))
  return { allowed: !blockedUntil, retryAt: blockedUntil || undefined }
}

export function parseUserAgent(userAgent: string) {
  const browser = /Edg\//.test(userAgent) ? 'Microsoft Edge' : /Chrome\//.test(userAgent) ? 'Chrome' : /Firefox\//.test(userAgent) ? 'Firefox' : /Safari\//.test(userAgent) ? 'Safari' : 'Unknown browser'
  const operatingSystem = /Windows/.test(userAgent) ? 'Windows' : /Android/.test(userAgent) ? 'Android' : /iPhone|iPad/.test(userAgent) ? 'iOS' : /Mac OS/.test(userAgent) ? 'macOS' : /Linux/.test(userAgent) ? 'Linux' : 'Unknown OS'
  return { browser, operatingSystem }
}
