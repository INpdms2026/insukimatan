import { createFileRoute, useNavigate, Link } from '@tanstack/react-router'
import { useState } from 'react'
import { Activity, Mail, KeyRound, AlertCircle, CheckCircle, ArrowRight, Info } from 'lucide-react'
import { useAuth } from './__root'
import { findUserByEmail } from '@/lib/mockData'

export const Route = createFileRoute('/login')({
  component: LoginPage,
})

function LoginPage() {
  const { login, user } = useAuth()
  const navigate = useNavigate()
  const [step, setStep] = useState<'email' | 'otp'>('email')
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [generatedOtp, setGeneratedOtp] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  // Already logged in
  if (user) {
    navigate({ to: '/' })
    return null
  }

  const handleSendOtp = (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!email.trim()) return setError('Please enter your email address.')
    const found = findUserByEmail(email)
    if (!found) return setError('Email not registered. Contact your DILG administrator.')
    if (!found.active) return setError('Account is deactivated. Contact your administrator.')
    const code = String(Math.floor(100000 + Math.random() * 900000))
    setGeneratedOtp(code)
    setStep('otp')
  }

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    setTimeout(() => {
      if (otp !== generatedOtp) {
        setError('Invalid OTP. Please check the code and try again.')
        setLoading(false)
        return
      }
      const found = findUserByEmail(email)!
      login({ id: found.id, email: found.email, name: found.name, role: found.role, lgu: found.lgu })
      navigate({ to: '/' })
    }, 800)
  }

  const DEMO_ACCOUNTS = [
    { email: 'admin@dilg-ilocos.gov.ph', role: 'Admin' },
    { email: 'monitor@dilg-ilocos.gov.ph', role: 'DILG Monitor' },
    { email: 'encoder.laoag@lgu.gov.ph', role: 'LGU Encoder (Laoag)' },
    { email: 'viewer@dilg-ilocos.gov.ph', role: 'Viewer' },
  ]

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-900 via-blue-800 to-blue-700 flex flex-col">
      {/* Header banner */}
      <div className="bg-blue-950/50 text-white text-center py-3 px-4 text-xs">
        <p className="font-medium">Republic of the Philippines &nbsp;|&nbsp; Department of the Interior and Local Government &nbsp;|&nbsp; Region I – Ilocos Norte</p>
      </div>

      <div className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md">
          {/* Logo card */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-20 h-20 bg-white rounded-2xl shadow-xl mb-4">
              <Activity className="w-10 h-10 text-blue-800" />
            </div>
            <h1 className="text-3xl font-bold text-white">SUKIMATAN AI</h1>
            <p className="text-blue-200 text-sm mt-1 leading-relaxed px-4">
              Smart Unified Knowledge-based Infrastructure<br />Monitoring and Tracking AI Network
            </p>
          </div>

          {/* Login card */}
          <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
            <div className="bg-blue-800 px-6 py-4">
              <h2 className="text-white font-semibold text-lg">
                {step === 'email' ? 'Secure Sign In' : 'Verify OTP'}
              </h2>
              <p className="text-blue-200 text-sm">
                {step === 'email' ? 'Enter your government email address' : `OTP sent to ${email}`}
              </p>
            </div>
            <div className="p-6">
              {step === 'email' ? (
                <form onSubmit={handleSendOtp} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Email Address</label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="yourname@dilg-ilocos.gov.ph"
                        className="w-full pl-9 pr-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                        autoComplete="email"
                      />
                    </div>
                  </div>
                  {error && (
                    <div className="flex items-center gap-2 text-red-600 bg-red-50 border border-red-200 rounded-lg p-3 text-sm">
                      <AlertCircle className="w-4 h-4 flex-shrink-0" />
                      {error}
                    </div>
                  )}
                  <button
                    type="submit"
                    className="w-full flex items-center justify-center gap-2 bg-blue-800 hover:bg-blue-700 text-white font-semibold py-2.5 px-4 rounded-lg transition-colors"
                  >
                    Send OTP <ArrowRight className="w-4 h-4" />
                  </button>
                  <p className="text-center text-sm text-gray-600">
                    Don't have an account?{' '}
                    <Link to="/register" className="text-blue-700 font-medium hover:underline">
                      Register
                    </Link>
                  </p>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-4">
                  {/* Demo OTP display */}
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 flex items-start gap-2">
                    <Info className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                    <div className="text-sm">
                      <p className="font-medium text-amber-800">Demo Mode – Your OTP:</p>
                      <p className="text-amber-700 text-2xl font-bold tracking-widest mt-1">{generatedOtp}</p>
                      <p className="text-amber-600 text-xs mt-1">(In production, this would be emailed to you)</p>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Enter 6-Digit OTP</label>
                    <div className="relative">
                      <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="text"
                        value={otp}
                        onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="000000"
                        className="w-full pl-9 pr-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm tracking-widest text-center text-lg font-bold"
                        maxLength={6}
                        autoComplete="one-time-code"
                        autoFocus
                      />
                    </div>
                  </div>
                  {error && (
                    <div className="flex items-center gap-2 text-red-600 bg-red-50 border border-red-200 rounded-lg p-3 text-sm">
                      <AlertCircle className="w-4 h-4 flex-shrink-0" />
                      {error}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={loading || otp.length !== 6}
                    className="w-full flex items-center justify-center gap-2 bg-blue-800 hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-semibold py-2.5 px-4 rounded-lg transition-colors"
                  >
                    {loading ? 'Verifying...' : <>Verify & Sign In <CheckCircle className="w-4 h-4" /></>}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setStep('email'); setOtp(''); setError('') }}
                    className="w-full text-center text-sm text-blue-700 hover:underline"
                  >
                    ← Back to email
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* Demo accounts */}
          <div className="mt-6 bg-white/10 rounded-xl p-4 backdrop-blur-sm">
            <p className="text-white text-sm font-semibold mb-3 flex items-center gap-2">
              <Info className="w-4 h-4" /> Demo Accounts
            </p>
            <div className="grid grid-cols-1 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  onClick={() => { setEmail(acc.email); setStep('email'); setError('') }}
                  className="flex items-center justify-between text-left bg-white/10 hover:bg-white/20 rounded-lg px-3 py-2 transition-colors"
                >
                  <span className="text-blue-100 text-xs font-medium">{acc.email}</span>
                  <span className="text-blue-300 text-xs bg-blue-800/50 px-2 py-0.5 rounded">{acc.role}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="text-center py-4 text-blue-300 text-xs">
        © 2025 DILG Ilocos Norte &nbsp;|&nbsp; SUKIMATAN AI v1.0 &nbsp;|&nbsp; All rights reserved
      </div>
    </div>
  )
}
