export interface ApiResponse<T> {
  success: boolean
  data?: T
  error?: { code: string; message: string; fields?: Record<string, string> }
  requestId: string
}

export async function authRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    credentials: 'include',
    ...init,
    headers: { 'Content-Type': 'application/json', ...init.headers },
  })
  const payload = await response.json() as ApiResponse<T>
  if (!response.ok || !payload.success || !payload.data) {
    const error = new Error(payload.error?.message || 'The request could not be completed.') as Error & { fields?: Record<string, string>; code?: string }
    error.fields = payload.error?.fields
    error.code = payload.error?.code
    throw error
  }
  return payload.data
}

export async function createDeviceFingerprint(): Promise<string> {
  const source = [
    navigator.userAgent,
    navigator.language,
    navigator.platform,
    `${screen.width}x${screen.height}x${screen.colorDepth}`,
    Intl.DateTimeFormat().resolvedOptions().timeZone,
  ].join('|')
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(source))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}
