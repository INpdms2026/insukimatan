import { decrypt } from './crypto'
import { getServerConfig } from './config'

interface VerificationMessage {
  recipient: string
  code: string
  verificationUrl?: string
  expiresInMinutes: number
}

export async function sendEmailVerification(message: VerificationMessage): Promise<void> {
  const config = getServerConfig()
  if (!config.RESEND_API_KEY || !config.AUTH_EMAIL_FROM) {
    throw new Error('Email delivery is not configured')
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: config.AUTH_EMAIL_FROM,
      to: [message.recipient],
      subject: 'Verify your SUKIMATAN AI account',
      html: emailVerificationTemplate(message),
    }),
  })

  if (!response.ok) throw new Error('Email provider rejected the request')
}

export async function sendSmsVerification(mobileEncrypted: string, code: string): Promise<void> {
  const config = getServerConfig()
  if (!config.SEMAPHORE_API_KEY) throw new Error('SMS delivery is not configured')
  const number = decrypt(mobileEncrypted).replace(/^\+/, '')
  const body = new URLSearchParams({
    apikey: config.SEMAPHORE_API_KEY,
    number,
    message: `Your SUKIMATAN AI verification code is ${code}. It expires in 5 minutes. Do not share this code.`,
  })
  if (config.SEMAPHORE_SENDER_NAME) body.set('sendername', config.SEMAPHORE_SENDER_NAME)

  const response = await fetch('https://api.semaphore.co/api/v4/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  })
  if (!response.ok) throw new Error('SMS provider rejected the request')
}

export async function sendNewLoginNotification(input: {
  recipient: string
  browser: string
  operatingSystem: string
  location: string
  occurredAt: Date
}): Promise<void> {
  const config = getServerConfig()
  if (!config.RESEND_API_KEY || !config.AUTH_EMAIL_FROM) return
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: config.AUTH_EMAIL_FROM,
      to: [input.recipient],
      subject: 'New sign-in to your SUKIMATAN AI account',
      html: `
        <div style="font-family:Arial,sans-serif;color:#172033;line-height:1.6;max-width:620px;margin:auto">
          <h1 style="font-size:22px">New sign-in detected</h1>
          <p>A sign-in to your account was completed from a new or changed environment.</p>
          <table style="border-collapse:collapse;width:100%">
            <tr><td style="padding:8px;border-bottom:1px solid #dde3ed">Browser</td><td>${escapeHtml(input.browser)}</td></tr>
            <tr><td style="padding:8px;border-bottom:1px solid #dde3ed">Operating system</td><td>${escapeHtml(input.operatingSystem)}</td></tr>
            <tr><td style="padding:8px;border-bottom:1px solid #dde3ed">Approximate location</td><td>${escapeHtml(input.location)}</td></tr>
            <tr><td style="padding:8px">Time</td><td>${input.occurredAt.toISOString()}</td></tr>
          </table>
          <p>If this was not you, reset your password and contact your administrator immediately.</p>
        </div>`,
    }),
  })
  if (!response.ok) throw new Error('Login notification could not be delivered')
}

function emailVerificationTemplate(message: VerificationMessage): string {
  const link = message.verificationUrl
    ? `<p><a href="${escapeHtml(message.verificationUrl)}" style="display:inline-block;background:#123c69;color:white;text-decoration:none;padding:12px 18px;border-radius:7px">Verify email address</a></p>`
    : ''
  return `
    <div style="font-family:Arial,sans-serif;color:#172033;line-height:1.6;max-width:620px;margin:auto">
      <p style="font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#52627a">Department of the Interior and Local Government</p>
      <h1 style="font-size:24px">Confirm your email address</h1>
      <p>Enter this one-time code to continue creating your SUKIMATAN AI account:</p>
      <div style="font-size:32px;font-weight:700;letter-spacing:.3em;background:#eef3f8;padding:18px;text-align:center;border-radius:8px">${message.code}</div>
      <p>This code expires in ${message.expiresInMinutes} minutes and can be used only once.</p>
      ${link}
      <p style="font-size:13px;color:#667085">If you did not request this account, you can ignore this message. Never share verification codes.</p>
    </div>`
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>'"]/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#39;',
    '"': '&quot;',
  })[character] || character)
}
