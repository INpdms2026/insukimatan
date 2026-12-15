import { createFileRoute } from '@tanstack/react-router'
import { resendOtp } from '@/server/auth/service'
import { publicPost } from '@/server/auth/routes'

export const Route = createFileRoute('/api/auth/resend')({
  server: { handlers: { POST: publicPost(resendOtp) } },
})
