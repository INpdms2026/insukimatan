import { createFileRoute } from '@tanstack/react-router'
import { sessionsApi } from '@/server/auth/service'
import { protectedHandler } from '@/server/auth/routes'

export const Route = createFileRoute('/api/auth/sessions')({
  server: { handlers: { GET: protectedHandler(sessionsApi), DELETE: protectedHandler(sessionsApi) } },
})
