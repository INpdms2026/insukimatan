import { z } from 'zod'

const optionalUrl = z.string().url().optional()

const serverConfigSchema = z.object({
  AUTH_OTP_SECRET: z.string().min(32),
  AUTH_TOKEN_SECRET: z.string().min(32),
  AUTH_ENCRYPTION_KEY: z.string().min(43),
  APP_URL: optionalUrl,
  RESEND_API_KEY: z.string().optional(),
  AUTH_EMAIL_FROM: z.string().email().optional(),
  SEMAPHORE_API_KEY: z.string().optional(),
  SEMAPHORE_SENDER_NAME: z.string().max(11).optional(),
})

export type ServerConfig = z.infer<typeof serverConfigSchema>

let cachedConfig: ServerConfig | undefined

export function getServerConfig(): ServerConfig {
  if (!cachedConfig) {
    cachedConfig = serverConfigSchema.parse(process.env)
  }
  return cachedConfig
}
