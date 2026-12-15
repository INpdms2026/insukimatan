import { createFileRoute } from '@tanstack/react-router'
import { verifyEmailLink, verifyEmailOtp } from '@/server/auth/service'
import { publicPost } from '@/server/auth/routes'

export const Route = createFileRoute('/api/auth/verify-email')({
  server: { handlers: { GET: ({ request }) => verifyEmailLink(request), POST: publicPost(verifyEmailOtp) } },
})
