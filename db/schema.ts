import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'

export const accountStatus = pgEnum('account_status', [
  'pending',
  'verified',
  'active',
  'locked',
  'disabled',
])
export const verificationChannel = pgEnum('verification_channel', ['email', 'sms', 'login_mfa'])
export const sessionStatus = pgEnum('session_status', ['pending_mfa', 'active', 'revoked', 'expired'])

export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    identityUserId: text('identity_user_id').unique(),
    username: text('username').notNull(),
    email: text('email').notNull(),
    mobileHash: text('mobile_hash').notNull(),
    status: accountStatus('status').notNull().default('pending'),
    role: text('role').notNull().default('viewer'),
    failedLoginAttempts: integer('failed_login_attempts').notNull().default(0),
    lockedUntil: timestamp('locked_until', { withTimezone: true }),
    passwordChangedAt: timestamp('password_changed_at', { withTimezone: true }),
    activatedAt: timestamp('activated_at', { withTimezone: true }),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('users_username_lower_unique').on(table.username),
    uniqueIndex('users_email_lower_unique').on(table.email),
    uniqueIndex('users_mobile_hash_unique').on(table.mobileHash),
    index('users_status_index').on(table.status),
  ],
)

export const userProfiles = pgTable('user_profiles', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().unique().references(() => users.id, { onDelete: 'cascade' }),
  firstName: text('first_name').notNull(),
  middleName: text('middle_name'),
  lastName: text('last_name').notNull(),
  organization: text('organization').notNull(),
  position: text('position').notNull(),
  mobileEncrypted: text('mobile_encrypted').notNull(),
  mobileLast4: text('mobile_last4').notNull(),
  privacyConsentAt: timestamp('privacy_consent_at', { withTimezone: true }).notNull(),
  termsAcceptedAt: timestamp('terms_accepted_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const userVerifications = pgTable('user_verifications', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().unique().references(() => users.id, { onDelete: 'cascade' }),
  emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true }),
  mobileVerifiedAt: timestamp('mobile_verified_at', { withTimezone: true }),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const otpCodes = pgTable(
  'otp_codes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    channel: verificationChannel('channel').notNull(),
    codeHash: text('code_hash').notNull(),
    challengeHash: text('challenge_hash').notNull(),
    attempts: integer('attempts').notNull().default(0),
    maxAttempts: integer('max_attempts').notNull().default(5),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    resendAvailableAt: timestamp('resend_available_at', { withTimezone: true }).notNull(),
    usedAt: timestamp('used_at', { withTimezone: true }),
    invalidatedAt: timestamp('invalidated_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('otp_user_channel_index').on(table.userId, table.channel),
    index('otp_challenge_hash_index').on(table.challengeHash),
  ],
)

export const trustedDevices = pgTable(
  'trusted_devices',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    deviceHash: text('device_hash').notNull(),
    tokenHash: text('token_hash').notNull().unique(),
    deviceName: text('device_name'),
    browser: text('browser'),
    operatingSystem: text('operating_system'),
    firstIpHash: text('first_ip_hash'),
    lastIpHash: text('last_ip_hash'),
    lastLocation: text('last_location'),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('trusted_user_device_unique').on(table.userId, table.deviceHash)],
)

export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    identitySessionId: text('identity_session_id'),
    status: sessionStatus('status').notNull().default('pending_mfa'),
    deviceHash: text('device_hash').notNull(),
    ipHash: text('ip_hash').notNull(),
    userAgent: text('user_agent'),
    location: text('location'),
    csrfTokenHash: text('csrf_token_hash'),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('sessions_user_status_index').on(table.userId, table.status)],
)

export const loginHistory = pgTable('login_history', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
  identifierHash: text('identifier_hash').notNull(),
  successful: boolean('successful').notNull(),
  failureReason: text('failure_reason'),
  newDevice: boolean('new_device').notNull().default(false),
  deviceHash: text('device_hash'),
  ipHash: text('ip_hash').notNull(),
  userAgent: text('user_agent'),
  location: text('location'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    actorUserId: uuid('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
    action: text('action').notNull(),
    resourceType: text('resource_type').notNull(),
    resourceId: text('resource_id'),
    outcome: text('outcome').notNull(),
    ipHash: text('ip_hash'),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('audit_actor_created_index').on(table.actorUserId, table.createdAt)],
)

export const passwordResetTokens = pgTable('password_reset_tokens', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  usedAt: timestamp('used_at', { withTimezone: true }),
  requestedIpHash: text('requested_ip_hash').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const refreshTokens = pgTable('refresh_tokens', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  sessionId: uuid('session_id').notNull().references(() => sessions.id, { onDelete: 'cascade' }),
  tokenFamilyHash: text('token_family_hash').notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  parentTokenHash: text('parent_token_hash'),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  rotatedAt: timestamp('rotated_at', { withTimezone: true }),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const rateLimits = pgTable(
  'rate_limits',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    action: text('action').notNull(),
    identifierHash: text('identifier_hash').notNull(),
    attempts: integer('attempts').notNull().default(1),
    windowStartedAt: timestamp('window_started_at', { withTimezone: true }).notNull().defaultNow(),
    blockedUntil: timestamp('blocked_until', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('rate_limits_action_identifier_unique').on(table.action, table.identifierHash)],
)
