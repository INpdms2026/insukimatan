import { createFileRoute } from '@tanstack/react-router'
import { refresh } from '@/server/auth/service'
import { protectedHandler } from '@/server/auth/routes'

export const Route = createFileRoute('/api/auth/refresh')({
  server: { handlers: { POST: protectedHandler(refresh) } },
})
