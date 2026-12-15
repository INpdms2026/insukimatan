import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import { AlertCircle, ArrowRight, Check, CheckCircle2, Eye, EyeOff, LoaderCircle, LockKeyhole, Mail, Pencil, Phone, ShieldCheck } from 'lucide-react'
import { AuthBrandPanel } from '@/components/auth/AuthBrandPanel'
import { OtpInput } from '@/components/auth/OtpInput'
import { PasswordStrength, passwordRules } from '@/components/auth/PasswordStrength'
import { authRequest } from '@/lib/auth-client'

export const Route = createFileRoute('/register')({ component: RegisterPage })

type Step = 'details' | 'email' | 'mobile' | 'complete'
type FormState = {
  firstName: string; middleName: string; lastName: string; username: string; email: string; mobile: string
  organization: string; position: string; password: string; confirmPassword: string; termsAccepted: boolean; privacyConsent: boolean
}
type Challenge = { challengeToken: string; expiresInSeconds: number; resendInSeconds: number; destination?: string }

const initialForm: FormState = {
  firstName: '', middleName: '', lastName: '', username: '', email: '', mobile: '+63', organization: '', position: '', password: '', confirmPassword: '', termsAccepted: false, privacyConsent: false,
}
const steps: Array<{ key: Step; label: string }> = [
  { key: 'details', label: 'Account Details' }, { key: 'email', label: 'Email Verification' }, { key: 'mobile', label: 'Mobile Verification' }, { key: 'complete', label: 'Complete' },
]

function RegisterPage() {
  const [step, setStep] = useState<Step>('details')
  const [form, setForm] = useState(initialForm)
  const [challengeToken, setChallengeToken] = useState('')
  const [activationToken, setActivationToken] = useState('')
  const [destination, setDestination] = useState('')
  const [otp, setOtp] = useState('')
  const [seconds, setSeconds] = useState(0)
  const [resendSeconds, setResendSeconds] = useState(0)
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const activeIndex = steps.findIndex((item) => item.key === step)
  const passwordValid = useMemo(() => passwordRules.every((rule) => rule.test(form.password)), [form.password])

  useEffect(() => {
    if (seconds <= 0 && resendSeconds <= 0) return
    const timer = window.setInterval(() => {
      setSeconds((value) => Math.max(0, value - 1))
      setResendSeconds((value) => Math.max(0, value - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [seconds, resendSeconds])

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get('email_token')
    if (!token) return
    setLoading(true)
    authRequest<Challenge>(`/api/auth/verify-email?token=${encodeURIComponent(token)}`)
      .then((result) => applyChallenge(result, 'mobile', 'Email verified. A mobile verification code was sent.'))
      .catch((requestError: Error) => setError(requestError.message))
      .finally(() => setLoading(false))
    window.history.replaceState({}, '', '/register')
  }, [])

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
    setFieldErrors((current) => ({ ...current, [key]: '' }))
  }

  const applyChallenge = (result: Challenge, nextStep: Step, notice: string) => {
    setChallengeToken(result.challengeToken)
    setDestination(result.destination || (nextStep === 'email' ? form.email : 'your registered mobile number'))
    setSeconds(result.expiresInSeconds)
    setResendSeconds(result.resendInSeconds)
    setOtp('')
    setStep(nextStep)
    setMessage(notice)
  }

  const startRegistration = async (event: React.FormEvent) => {
    event.preventDefault(); setError(''); setMessage(''); setFieldErrors({}); setLoading(true)
    try {
      const result = await authRequest<Challenge>('/api/auth/register', { method: 'POST', body: JSON.stringify(form) })
      applyChallenge(result, 'email', 'A secure code and verification link were sent to your email.')
    } catch (requestError) {
      const typedError = requestError as Error & { fields?: Record<string, string> }
      setError(typedError.message); setFieldErrors(typedError.fields || {})
    } finally { setLoading(false) }
  }

  const verifyOtp = async (event: React.FormEvent) => {
    event.preventDefault(); if (otp.length !== 6) return; setError(''); setMessage(''); setLoading(true)
    try {
      if (step === 'email') {
        const result = await authRequest<Challenge>('/api/auth/verify-email', { method: 'POST', body: JSON.stringify({ challengeToken, code: otp }) })
        applyChallenge(result, 'mobile', 'Email verified. A code was sent to your registered mobile number.')
      } else {
        const result = await authRequest<{ activationToken: string }>('/api/auth/verify-mobile', { method: 'POST', body: JSON.stringify({ challengeToken, code: otp }) })
        setActivationToken(result.activationToken); setOtp(''); setStep('complete'); setMessage('Both contact methods are verified. Activate your account to finish.')
      }
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'Verification failed.') }
    finally { setLoading(false) }
  }

  const resend = async () => {
    setError(''); setLoading(true)
    try {
      const result = await authRequest<Challenge>('/api/auth/resend', { method: 'POST', body: JSON.stringify({ challengeToken }) })
      applyChallenge(result, step, 'A new code was sent. Previous codes are no longer valid.')
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'A new code could not be sent.') }
    finally { setLoading(false) }
  }

  const activate = async (event: React.FormEvent) => {
    event.preventDefault(); setError('')
    if (!passwordValid) return setError('Enter a password that meets every security requirement.')
    setLoading(true)
    try {
      await authRequest('/api/auth/activate', { method: 'POST', body: JSON.stringify({ activationToken, password: form.password }) })
      setMessage('Account activated successfully. Redirecting to secure sign in.')
      window.setTimeout(() => { window.location.href = '/login?activated=1' }, 900)
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'Account activation failed.') }
    finally { setLoading(false) }
  }

  const restart = () => {
    setStep('details'); setChallengeToken(''); setOtp(''); setError(''); setMessage('Update your details and submit again to restart verification.')
  }

  return (
    <main className="min-h-screen bg-[#edf1f4] lg:p-5">
      <div className="mx-auto grid min-h-screen max-w-[1500px] overflow-hidden bg-white shadow-[0_24px_80px_rgba(15,36,50,0.16)] lg:min-h-[calc(100vh-2.5rem)] lg:grid-cols-[0.78fr_1.22fr] lg:rounded-[28px]">
        <AuthBrandPanel />
        <section className="px-5 py-7 sm:px-9 lg:px-14 lg:py-10">
          <div className="mx-auto max-w-3xl">
            <div className="mb-8 flex items-start justify-between gap-4">
              <div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-teal-800">Secure registration</p><h2 className="font-display mt-2 text-2xl font-bold text-slate-950 sm:text-3xl">Create your authorized user account</h2></div>
              <Link to="/login" className="hidden text-sm font-semibold text-teal-800 hover:text-teal-950 sm:block">Sign in</Link>
            </div>
            <Progress activeIndex={activeIndex} />
            {(message || error) && <Notice error={error}>{error || message}</Notice>}

            {step === 'details' && <form onSubmit={startRegistration} noValidate>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="First Name" required error={fieldErrors.firstName}><input value={form.firstName} onChange={(event) => update('firstName', event.target.value)} autoComplete="given-name" /></Field>
                <Field label="Middle Name" hint="Optional" error={fieldErrors.middleName}><input value={form.middleName} onChange={(event) => update('middleName', event.target.value)} autoComplete="additional-name" /></Field>
                <Field label="Last Name" required error={fieldErrors.lastName}><input value={form.lastName} onChange={(event) => update('lastName', event.target.value)} autoComplete="family-name" /></Field>
                <Field label="Username" required hint="4–32 characters" error={fieldErrors.username}><input value={form.username} onChange={(event) => update('username', event.target.value.toLowerCase())} autoComplete="username" /></Field>
                <Field label="Email Address" required error={fieldErrors.email}><input type="email" value={form.email} onChange={(event) => update('email', event.target.value)} autoComplete="email" /></Field>
                <Field label="Mobile Number" required hint="+63XXXXXXXXXX" error={fieldErrors.mobile}><input type="tel" value={form.mobile} onChange={(event) => update('mobile', event.target.value.replace(/[^+\d]/g, '').slice(0, 13))} autoComplete="tel" inputMode="tel" /></Field>
                <Field label="Organization / Agency" required error={fieldErrors.organization}><input value={form.organization} onChange={(event) => update('organization', event.target.value)} autoComplete="organization" /></Field>
                <Field label="Position / Role" required error={fieldErrors.position}><input value={form.position} onChange={(event) => update('position', event.target.value)} autoComplete="organization-title" /></Field>
                <div className="sm:col-span-2">
                  <Field label="Password" required error={fieldErrors.password}><div className="relative"><input type={showPassword ? 'text' : 'password'} value={form.password} onChange={(event) => update('password', event.target.value)} autoComplete="new-password" className="pr-12" /><button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute right-1 top-1 grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div></Field>
                  <PasswordStrength password={form.password} />
                </div>
                <Field label="Confirm Password" required error={fieldErrors.confirmPassword}><input type={showPassword ? 'text' : 'password'} value={form.confirmPassword} onChange={(event) => update('confirmPassword', event.target.value)} autoComplete="new-password" /></Field>
              </div>
              <div className="mt-6 space-y-3 rounded-xl border border-slate-200 p-4">
                <Consent checked={form.termsAccepted} onChange={(value) => update('termsAccepted', value)}>I accept the <a href="/terms" className="font-semibold text-teal-800 underline">Terms and Conditions</a>.</Consent>
                <Consent checked={form.privacyConsent} onChange={(value) => update('privacyConsent', value)}>I consent to personal data processing under the <a href="/privacy" className="font-semibold text-teal-800 underline">Privacy Policy</a>.</Consent>
                {(fieldErrors.termsAccepted || fieldErrors.privacyConsent) && <p className="text-xs text-rose-700">Both consent items are required.</p>}
              </div>
              <div className="mt-7 flex flex-col-reverse items-center justify-between gap-4 sm:flex-row"><Link to="/login" className="text-sm font-semibold text-slate-600">Already registered? Sign in</Link><PrimaryButton loading={loading}>Continue to email verification <ArrowRight className="h-4 w-4" /></PrimaryButton></div>
            </form>}

            {(step === 'email' || step === 'mobile') && <form onSubmit={verifyOtp}>
              <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-slate-50/70 p-5 sm:p-7">
                <div className="mb-6 flex items-start gap-4"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-teal-800 text-white">{step === 'email' ? <Mail className="h-5 w-5" /> : <Phone className="h-5 w-5" />}</span><div><h3 className="font-display text-xl font-bold text-slate-950">Verify your {step === 'email' ? 'email address' : 'mobile number'}</h3><p className="mt-1 text-sm leading-6 text-slate-600">Enter the code sent to <strong className="text-slate-800">{destination}</strong>. Expires in <strong>{formatTime(seconds)}</strong>.</p></div></div>
                <OtpInput value={otp} onChange={setOtp} disabled={loading} />
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm"><button type="button" onClick={restart} className="inline-flex items-center gap-1.5 font-semibold text-slate-600"><Pencil className="h-3.5 w-3.5" /> Change {step === 'email' ? 'email' : 'mobile'}</button><button type="button" onClick={resend} disabled={loading || resendSeconds > 0} className="font-semibold text-teal-800 disabled:text-slate-400">{resendSeconds > 0 ? `Resend in ${resendSeconds}s` : 'Resend code'}</button></div>
              </div>
              <div className="mt-7 flex justify-end"><PrimaryButton loading={loading} disabled={otp.length !== 6}>Verify {step} <ArrowRight className="h-4 w-4" /></PrimaryButton></div>
            </form>}

            {step === 'complete' && <form onSubmit={activate} className="mx-auto max-w-xl">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-6 text-center"><span className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-emerald-700 text-white"><ShieldCheck className="h-7 w-7" /></span><h3 className="font-display text-2xl font-bold text-slate-950">Verification complete</h3><p className="mt-2 text-sm leading-6 text-slate-600">Your verified account is ready for secure activation.</p></div>
              {!form.password && <div className="mt-5"><Field label="Re-enter your password" required><input type="password" value={form.password} onChange={(event) => update('password', event.target.value)} autoComplete="new-password" /></Field><PasswordStrength password={form.password} /></div>}
              <PrimaryButton loading={loading} className="mt-6 w-full justify-center"><LockKeyhole className="h-4 w-4" /> Activate secure account</PrimaryButton>
            </form>}
          </div>
        </section>
      </div>
    </main>
  )
}

function Progress({ activeIndex }: { activeIndex: number }) {
  return <ol className="mb-8 grid grid-cols-4 gap-2" aria-label="Registration progress">{steps.map((item, index) => <li key={item.key} aria-current={index === activeIndex ? 'step' : undefined}><div className={`mb-2 h-1.5 rounded-full ${index <= activeIndex ? 'bg-teal-700' : 'bg-slate-200'}`} /><div className="flex items-center gap-2"><span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-bold ${index < activeIndex ? 'bg-teal-700 text-white' : index === activeIndex ? 'border-2 border-teal-700 text-teal-800' : 'bg-slate-100 text-slate-400'}`}>{index < activeIndex ? <Check className="h-3.5 w-3.5" /> : index + 1}</span><span className="hidden text-xs font-semibold text-slate-600 md:block">{item.label}</span></div></li>)}</ol>
}

function Notice({ error, children }: { error: string; children: React.ReactNode }) {
  return <div role="status" className={`mb-6 flex items-start gap-3 rounded-xl border p-4 text-sm ${error ? 'border-rose-200 bg-rose-50 text-rose-800' : 'border-emerald-200 bg-emerald-50 text-emerald-800'}`}>{error ? <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />}<span>{children}</span></div>
}

function Field({ label, hint, required, error, children }: { label: string; hint?: string; required?: boolean; error?: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-1.5 flex items-center justify-between text-sm font-semibold text-slate-800"><span>{label}{required && <span className="ml-1 text-rose-600">*</span>}</span>{hint && <span className="text-xs font-normal text-slate-400">{hint}</span>}</span><div className="auth-field">{children}</div>{error && <span className="mt-1.5 block text-xs text-rose-700">{error}</span>}</label>
}

function Consent({ checked, onChange, children }: { checked: boolean; onChange: (checked: boolean) => void; children: React.ReactNode }) {
  return <label className="flex cursor-pointer items-start gap-3 text-sm leading-6 text-slate-600"><input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="mt-1 h-4 w-4 rounded border-slate-300 accent-teal-700" /><span>{children}</span></label>
}

function PrimaryButton({ loading, disabled, className = '', children }: { loading: boolean; disabled?: boolean; className?: string; children: React.ReactNode }) {
  return <button type="submit" disabled={loading || disabled} className={`inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#123c52] px-5 py-3 text-sm font-bold text-white shadow-lg shadow-slate-900/10 transition hover:-translate-y-0.5 hover:bg-[#0d3043] focus:outline-none focus:ring-4 focus:ring-teal-700/20 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 ${className}`}>{loading && <LoaderCircle className="h-4 w-4 animate-spin" />}{children}</button>
}

function formatTime(totalSeconds: number) {
  return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, '0')}`
}
