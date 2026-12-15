import { createFileRoute } from '@tanstack/react-router'
import { verifyLoginMfa } from '@/server/auth/service'
import { publicPost } from '@/server/auth/routes'

export const Route = createFileRoute('/api/auth/login-mfa')({
  server: { handlers: { POST: publicPost(verifyLoginMfa) } },
})
