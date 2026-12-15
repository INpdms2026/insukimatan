import { createFileRoute } from '@tanstack/react-router'
import { forgotPassword } from '@/server/auth/service'
import { publicPost } from '@/server/auth/routes'

export const Route = createFileRoute('/api/auth/forgot-password')({
  server: { handlers: { POST: publicPost(forgotPassword) } },
})
