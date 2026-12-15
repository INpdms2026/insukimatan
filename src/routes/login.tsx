import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { AlertCircle, ArrowRight, CheckCircle2, Eye, EyeOff, KeyRound, LoaderCircle, LockKeyhole, Mail, ShieldCheck } from 'lucide-react'
import { AuthBrandPanel } from '@/components/auth/AuthBrandPanel'
import { OtpInput } from '@/components/auth/OtpInput'
import { PasswordStrength, passwordRules } from '@/components/auth/PasswordStrength'
import { authRequest, createDeviceFingerprint } from '@/lib/auth-client'

export const Route = createFileRoute('/login')({ component: LoginPage })

type Mode = 'login' | 'mfa' | 'forgot' | 'reset'

function LoginPage() {
  const [mode, setMode] = useState<Mode>('login')
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [challengeToken, setChallengeToken] = useState('')
  const [resetToken, setResetToken] = useState('')
  const [destination, setDestination] = useState('')
  const [otp, setOtp] = useState('')
  const [trustDevice, setTrustDevice] = useState(true)
  const [seconds, setSeconds] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('activated')) setMessage('Your account is active. Sign in with your username or email.')
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''))
    const recovery = hash.get('recovery_token')
    if (recovery) { setResetToken(recovery); setMode('reset'); window.history.replaceState({}, '', '/login') }
  }, [])

  useEffect(() => {
    if (seconds <= 0) return
    const timer = window.setInterval(() => setSeconds((value) => Math.max(0, value - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [seconds])

  const signIn = async (event: React.FormEvent) => {
    event.preventDefault(); setError(''); setMessage(''); setLoading(true)
    try {
      const deviceFingerprint = await createDeviceFingerprint()
      const result = await authRequest<{ mfaRequired: boolean; challengeToken?: string; destination?: string; expiresInSeconds?: number; redirectTo?: string }>('/api/auth/login', {
        method: 'POST', body: JSON.stringify({ identifier, password, deviceFingerprint }),
      })
      if (result.mfaRequired && result.challengeToken) {
        setChallengeToken(result.challengeToken); setDestination(result.destination || 'your email address'); setSeconds(result.expiresInSeconds || 600); setOtp(''); setMode('mfa'); setMessage('This device requires an additional verification step.')
      } else { window.location.href = result.redirectTo || '/' }
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'Sign-in failed.') }
    finally { setLoading(false) }
  }

  const verifyMfa = async (event: React.FormEvent) => {
    event.preventDefault(); if (otp.length !== 6) return; setError(''); setLoading(true)
    try {
      const result = await authRequest<{ redirectTo: string }>('/api/auth/login-mfa', { method: 'POST', body: JSON.stringify({ challengeToken, code: otp, trustDevice }) })
      window.location.href = result.redirectTo || '/'
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'Verification failed.') }
    finally { setLoading(false) }
  }

  const forgotPassword = async (event: React.FormEvent) => {
    event.preventDefault(); setError(''); setLoading(true)
    try {
      const result = await authRequest<{ message: string }>('/api/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email: identifier }) })
      setMessage(result.message)
    } catch { setMessage('If an eligible account exists, password reset instructions have been sent.') }
    finally { setLoading(false) }
  }

  const resetPassword = async (event: React.FormEvent) => {
    event.preventDefault(); setError('')
    if (!passwordRules.every((rule) => rule.test(password))) return setError('The new password does not meet all requirements.')
    if (password !== confirmPassword) return setError('Passwords do not match.')
    setLoading(true)
    try {
      const result = await authRequest<{ message: string }>('/api/auth/reset-password', { method: 'POST', body: JSON.stringify({ token: resetToken, password }) })
      setMessage(result.message); setPassword(''); setConfirmPassword(''); setMode('login')
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'Password reset failed.') }
    finally { setLoading(false) }
  }

  return (
    <main className="min-h-screen bg-[#edf1f4] lg:p-5">
      <div className="mx-auto grid min-h-screen max-w-[1250px] overflow-hidden bg-white shadow-[0_24px_80px_rgba(15,36,50,0.16)] lg:min-h-[calc(100vh-2.5rem)] lg:grid-cols-[1.05fr_0.95fr] lg:rounded-[28px]">
        <AuthBrandPanel />
        <section className="flex items-center px-5 py-10 sm:px-10 lg:px-14">
          <div className="mx-auto w-full max-w-md">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-teal-800">Authorized access</p>
            <h2 className="font-display mt-2 text-3xl font-bold text-slate-950">{mode === 'login' ? 'Sign in securely' : mode === 'mfa' ? 'Verify this device' : mode === 'forgot' ? 'Recover your account' : 'Set a new password'}</h2>
            <p className="mt-3 text-sm leading-6 text-slate-600">{mode === 'login' ? 'Use your username or verified email address and password.' : mode === 'mfa' ? `Enter the code sent to ${destination}.` : mode === 'forgot' ? 'Enter your verified email address. The response does not disclose whether an account exists.' : 'Choose a strong password you have not used before.'}</p>
            {(message || error) && <div role="status" className={`mt-6 flex items-start gap-3 rounded-xl border p-4 text-sm ${error ? 'border-rose-200 bg-rose-50 text-rose-800' : 'border-emerald-200 bg-emerald-50 text-emerald-800'}`}>{error ? <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />}<span>{error || message}</span></div>}

            {mode === 'login' && <form onSubmit={signIn} className="mt-7 space-y-5">
              <Field label="Username or Email"><div className="relative"><Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" /><input value={identifier} onChange={(event) => setIdentifier(event.target.value)} autoComplete="username" className="pl-10" required /></div></Field>
              <Field label="Password"><div className="relative"><LockKeyhole className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" /><input type={showPassword ? 'text' : 'password'} value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" className="px-10" required /><button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute right-1 top-1 grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div></Field>
              <div className="flex justify-end"><button type="button" onClick={() => { setMode('forgot'); setError(''); setMessage('') }} className="text-sm font-semibold text-teal-800">Forgot password?</button></div>
              <Submit loading={loading}>Sign in <ArrowRight className="h-4 w-4" /></Submit>
              <p className="text-center text-sm text-slate-600">Need an account? <Link to="/register" className="font-semibold text-teal-800">Register securely</Link></p>
            </form>}

            {mode === 'mfa' && <form onSubmit={verifyMfa} className="mt-7">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5"><div className="mb-5 flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-teal-800 text-white"><KeyRound className="h-5 w-5" /></span><div><p className="font-semibold text-slate-900">One-time verification code</p><p className="text-xs text-slate-500">Expires in {formatTime(seconds)}</p></div></div><OtpInput value={otp} onChange={setOtp} disabled={loading} /><label className="mt-5 flex items-start gap-3 text-sm leading-6 text-slate-600"><input type="checkbox" checked={trustDevice} onChange={(event) => setTrustDevice(event.target.checked)} className="mt-1 h-4 w-4 accent-teal-700" /><span>Trust this private device for 30 days. Do not use this option on shared computers.</span></label></div>
              <Submit loading={loading} disabled={otp.length !== 6} className="mt-6">Verify and continue <ShieldCheck className="h-4 w-4" /></Submit>
              <button type="button" onClick={() => setMode('login')} className="mt-4 w-full text-sm font-semibold text-slate-600">Return to sign in</button>
            </form>}

            {mode === 'forgot' && <form onSubmit={forgotPassword} className="mt-7 space-y-5"><Field label="Verified Email Address"><input type="email" value={identifier} onChange={(event) => setIdentifier(event.target.value)} autoComplete="email" required /></Field><Submit loading={loading}>Send reset instructions <ArrowRight className="h-4 w-4" /></Submit><button type="button" onClick={() => setMode('login')} className="w-full text-sm font-semibold text-slate-600">Return to sign in</button></form>}

            {mode === 'reset' && <form onSubmit={resetPassword} className="mt-7 space-y-5"><Field label="New Password"><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" required /></Field><PasswordStrength password={password} /><Field label="Confirm New Password"><input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" required /></Field><Submit loading={loading}>Update password <ShieldCheck className="h-4 w-4" /></Submit></form>}

            <div className="mt-8 flex items-center justify-center gap-2 text-xs text-slate-400"><ShieldCheck className="h-3.5 w-3.5" /> Protected by encrypted transport and monitored sessions</div>
          </div>
        </section>
      </div>
    </main>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-1.5 block text-sm font-semibold text-slate-800">{label}</span><div className="auth-field">{children}</div></label>
}

function Submit({ loading, disabled, className = '', children }: { loading: boolean; disabled?: boolean; className?: string; children: React.ReactNode }) {
  return <button type="submit" disabled={loading || disabled} className={`flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#123c52] px-5 py-3 text-sm font-bold text-white shadow-lg shadow-slate-900/10 transition hover:-translate-y-0.5 hover:bg-[#0d3043] focus:outline-none focus:ring-4 focus:ring-teal-700/20 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 ${className}`}>{loading && <LoaderCircle className="h-4 w-4 animate-spin" />}{children}</button>
}

function formatTime(totalSeconds: number) {
  return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, '0')}`
}
