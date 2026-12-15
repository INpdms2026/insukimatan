import { createFileRoute } from '@tanstack/react-router'
import { register } from '@/server/auth/service'
import { publicPost } from '@/server/auth/routes'

export const Route = createFileRoute('/api/auth/register')({
  server: { handlers: { POST: publicPost(register) } },
})
