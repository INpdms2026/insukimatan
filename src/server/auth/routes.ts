import { assertTrustedOrigin, jsonError, verifyCsrf } from './http'

export function publicPost(handler: (request: Request) => Promise<Response>) {
  return async ({ request }: { request: Request }) => {
    if (!assertTrustedOrigin(request)) return jsonError('INVALID_ORIGIN', 'The request origin is not allowed.', 403)
    return handler(request)
  }
}

export function protectedHandler(handler: (request: Request) => Promise<Response>) {
  return async ({ request }: { request: Request }) => {
    if (request.method !== 'GET' && (!assertTrustedOrigin(request) || !verifyCsrf(request))) {
      return jsonError('CSRF_FAILED', 'The security token is missing or invalid.', 403)
    }
    return handler(request)
  }
}
