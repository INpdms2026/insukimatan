import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { getServerConfig } from './config'

const encoder = new TextEncoder()

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url')
}

export function generateOtp(): string {
  const value = randomBytes(4).readUInt32BE(0) % 1_000_000
  return value.toString().padStart(6, '0')
}

export function secureHash(value: string): string {
  return createHmac('sha256', getServerConfig().AUTH_OTP_SECRET).update(value).digest('base64url')
}

export function safeEqual(left: string, right: string): boolean {
  const leftBytes = encoder.encode(left)
  const rightBytes = encoder.encode(right)
  return leftBytes.length === rightBytes.length && timingSafeEqual(leftBytes, rightBytes)
}

export function encrypt(value: string): string {
  const key = Buffer.from(getServerConfig().AUTH_ENCRYPTION_KEY, 'base64url')
  if (key.length !== 32) throw new Error('AUTH_ENCRYPTION_KEY must decode to 32 bytes')
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()])
  return [iv, cipher.getAuthTag(), encrypted].map((part) => part.toString('base64url')).join('.')
}

export function decrypt(value: string): string {
  const key = Buffer.from(getServerConfig().AUTH_ENCRYPTION_KEY, 'base64url')
  const [ivValue, tagValue, encryptedValue] = value.split('.')
  if (!ivValue || !tagValue || !encryptedValue) throw new Error('Invalid encrypted value')
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(ivValue, 'base64url'))
  decipher.setAuthTag(Buffer.from(tagValue, 'base64url'))
  return Buffer.concat([
    decipher.update(Buffer.from(encryptedValue, 'base64url')),
    decipher.final(),
  ]).toString('utf8')
}

interface SignedPayload {
  purpose: string
  subject: string
  expiresAt: number
  nonce: string
  [key: string]: unknown
}

export function signToken(payload: Omit<SignedPayload, 'nonce'>): string {
  const body = Buffer.from(JSON.stringify({ ...payload, nonce: randomToken(12) })).toString('base64url')
  const signature = createHmac('sha256', getServerConfig().AUTH_TOKEN_SECRET).update(body).digest('base64url')
  return `${body}.${signature}`
}

export function verifyToken(token: string, purpose: string): SignedPayload | null {
  const [body, signature] = token.split('.')
  if (!body || !signature) return null
  const expected = createHmac('sha256', getServerConfig().AUTH_TOKEN_SECRET).update(body).digest('base64url')
  if (!safeEqual(signature, expected)) return null
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SignedPayload
    if (payload.purpose !== purpose || payload.expiresAt <= Date.now()) return null
    return payload
  } catch {
    return null
  }
}
