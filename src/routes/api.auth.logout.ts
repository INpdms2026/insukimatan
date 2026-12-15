import { createFileRoute } from '@tanstack/react-router'
import { logout } from '@/server/auth/service'
import { protectedHandler } from '@/server/auth/routes'

export const Route = createFileRoute('/api/auth/logout')({
  server: { handlers: { POST: protectedHandler(logout) } },
})
