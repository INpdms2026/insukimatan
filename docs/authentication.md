# Authentication and Registration

SUKIMATAN AI uses Netlify Identity as the credential authority and Netlify Database as the application security record. Passwords are sent only to Netlify Identity during final account activation and are never written to the application database, logs, audit metadata, or browser storage. This platform-native design replaces the originally proposed Prisma and self-managed JWT implementation while retaining the required REST APIs, two-stage verification, session controls, device trust, and auditability.

## Registration Flow

1. The registration endpoint validates names, unique identifiers, Philippine E.164 mobile format, consent, and the 12-character password policy.
2. A pending application user is created and an email OTP plus signed verification link is delivered through Resend.
3. Email verification invalidates the email challenge and sends a five-minute SMS OTP through Semaphore.
4. Mobile verification creates a short-lived activation token.
5. Activation creates an auto-confirmed Netlify Identity user through the server-only admin API and changes the application account to `active`.

OTP values are generated with cryptographic randomness and stored only as keyed HMAC digests. Each new code invalidates prior codes for the same channel. Email codes expire after ten minutes, SMS codes after five minutes, resend is delayed for sixty seconds, and each challenge is limited to five attempts.

## Sign-In and Sessions

Users sign in with a username or email plus password. Netlify Identity validates the credential. The application then evaluates a privacy-preserving device fingerprint and the signed trusted-device cookie. Unknown devices receive an email MFA challenge before an application session becomes active. Trusted devices expire after thirty days.

Active application sessions use an HttpOnly, SameSite=Strict signed cookie, expire after eight hours, and must match both an active database session and the authenticated Netlify Identity user. Logout revokes the server session and clears both application and Identity state. Session listing and revocation are available through the sessions API.

## Environment Configuration

Copy `.env.example` into the appropriate Netlify environment configuration. Generate independent random values for each authentication secret. `AUTH_ENCRYPTION_KEY` must be exactly 32 random bytes encoded with base64url. Never reuse values across development, preview, and production contexts.

Resend requires `RESEND_API_KEY` and a verified `AUTH_EMAIL_FROM` sender. Semaphore requires `SEMAPHORE_API_KEY`; `SEMAPHORE_SENDER_NAME` is optional. Set `APP_URL` to the canonical HTTPS production origin so signed email links use the correct host.

## Operational Controls

- Keep Netlify Identity open registration disabled for direct client use. The Identity validation function permits only users created by the verified MFA activation flow.
- Review audit logs and login history for anomalous authentication activity.
- Rotate authentication secrets with a coordinated session revocation window.
- Configure provider-level rate limits and delivery monitoring in addition to the database-backed application limits.
- Add a managed CAPTCHA provider to the `LOGIN_BLOCKED` response path before broad public launch if the application is internet-facing.
- Replace the static CSP allowance for inline scripts with nonce-based CSP when the hosting runtime provides per-request nonces.

## API Surface

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/auth/register` | Create a pending registration and send email verification |
| GET/POST | `/api/auth/verify-email` | Verify a signed email link or email OTP |
| POST | `/api/auth/verify-mobile` | Verify the SMS OTP |
| POST | `/api/auth/resend` | Rotate and resend an eligible OTP |
| POST | `/api/auth/activate` | Create the Identity user and activate the account |
| POST | `/api/auth/login` | Validate credentials and evaluate device trust |
| POST | `/api/auth/login-mfa` | Complete unknown-device MFA |
| GET | `/api/auth/profile` | Retrieve the authenticated profile and CSRF token |
| POST | `/api/auth/logout` | Revoke the current session |
| POST | `/api/auth/refresh` | Refresh Identity state for an active session |
| GET/DELETE | `/api/auth/sessions` | List or revoke authenticated sessions |
| POST | `/api/auth/forgot-password` | Request an enumeration-safe recovery email |
| POST | `/api/auth/reset-password` | Redeem an Identity recovery token |

All responses use `{ success, data|error, requestId }`, disable caching, and avoid exposing provider or database details.
