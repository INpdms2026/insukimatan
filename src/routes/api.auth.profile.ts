import { createFileRoute } from '@tanstack/react-router'
import { profile } from '@/server/auth/service'

export const Route = createFileRoute('/api/auth/profile')({
  server: { handlers: { GET: ({ request }) => profile(request) } },
})
