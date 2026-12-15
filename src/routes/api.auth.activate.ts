import { createFileRoute } from '@tanstack/react-router'
import { activateAccount } from '@/server/auth/service'
import { publicPost } from '@/server/auth/routes'

export const Route = createFileRoute('/api/auth/activate')({
  server: { handlers: { POST: publicPost(activateAccount) } },
})
