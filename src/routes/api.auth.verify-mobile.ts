import { createFileRoute } from '@tanstack/react-router'
import { verifyMobileOtp } from '@/server/auth/service'
import { publicPost } from '@/server/auth/routes'

export const Route = createFileRoute('/api/auth/verify-mobile')({
  server: { handlers: { POST: publicPost(verifyMobileOtp) } },
})
