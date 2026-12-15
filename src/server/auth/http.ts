import { randomToken, secureHash } from './crypto'

export interface ApiSuccess<T> {
  success: true
  data: T
  requestId: string
}

export interface ApiFailure {
  success: false
  error: { code: string; message: string; fields?: Record<string, string> }
  requestId: string
}

export function requestId(): string {
  return crypto.randomUUID()
}

export function jsonSuccess<T>(data: T, status = 200, headers?: HeadersInit): Response {
  const id = requestId()
  const body: ApiSuccess<T> = { success: true, data, requestId: id }
  return Response.json(body, { status, headers: securityHeaders(headers, id) })
}

export function jsonError(code: string, message: string, status = 400, fields?: Record<string, string>): Response {
  const id = requestId()
  const body: ApiFailure = { success: false, error: { code, message, fields }, requestId: id }
  return Response.json(body, { status, headers: securityHeaders(undefined, id) })
}

function securityHeaders(input: HeadersInit | undefined, id: string): Headers {
  const headers = new Headers(input)
  headers.set('Cache-Control', 'no-store')
  headers.set('Content-Type', 'application/json; charset=utf-8')
  headers.set('X-Content-Type-Options', 'nosniff')
  headers.set('X-Request-Id', id)
  return headers
}

export function assertTrustedOrigin(request: Request): boolean {
  const origin = request.headers.get('origin')
  if (!origin) return false
  const expected = process.env.APP_URL || new URL(request.url).origin
  return origin === expected || origin === new URL(request.url).origin
}

export function clientContext(request: Request) {
  const ip = request.headers.get('x-nf-client-connection-ip') || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
  const country = request.headers.get('x-country') || 'Unknown region'
  const city = request.headers.get('x-nf-geo-city')
  const userAgent = request.headers.get('user-agent')?.slice(0, 500) || 'Unknown client'
  return {
    ipHash: secureHash(ip),
    location: city ? `${city}, ${country}` : country,
    userAgent,
  }
}

export function parseCookies(request: Request): Record<string, string> {
  return Object.fromEntries(
    (request.headers.get('cookie') || '')
      .split(';')
      .map((part) => part.trim().split('='))
      .filter(([key, value]) => Boolean(key && value))
      .map(([key, ...value]) => [key, decodeURIComponent(value.join('='))]),
  )
}

export function csrfCookie(): { token: string; header: string } {
  const token = randomToken(24)
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  return {
    token,
    header: `csrf_token=${encodeURIComponent(token)}; Path=/; Max-Age=3600; SameSite=Strict${secure}`,
  }
}

export function verifyCsrf(request: Request): boolean {
  const cookies = parseCookies(request)
  const header = request.headers.get('x-csrf-token')
  return Boolean(header && cookies.csrf_token && secureHash(header) === secureHash(cookies.csrf_token))
}
