import { createFileRoute } from '@tanstack/react-router'
import { login } from '@/server/auth/service'
import { publicPost } from '@/server/auth/routes'

export const Route = createFileRoute('/api/auth/login')({
  server: { handlers: { POST: publicPost(login) } },
})
