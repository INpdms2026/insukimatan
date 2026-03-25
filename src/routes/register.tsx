import { createFileRoute, useNavigate, Link } from '@tanstack/react-router'
import { useState } from 'react'
import { Activity, Mail, User, MapPin, AlertCircle, CheckCircle, ArrowRight, KeyRound } from 'lucide-react'
import { useAuth } from './__root'
import { findUserByEmail, addUser, ILOCOS_NORTE_LGUS } from '@/lib/mockData'
import type { UserRole } from '@/lib/types'

export const Route = createFileRoute('/register')({
  component: RegisterPage,
})

function RegisterPage() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [role, setRole] = useState<UserRole>('viewer')
  const [lgu, setLgu] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [loading, setLoading] = useState(false)

  if (user) {
    navigate({ to: '/' })
    return null
  }

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (!name.trim()) return setError('Please enter your full name.')
    if (!email.trim()) return setError('Please enter your email address.')
    if (!password.trim()) return setError('Please enter a password.')
    if (password.length < 6) return setError('Password must be at least 6 characters.')
    if (password !== confirmPassword) return setError('Passwords do not match.')
    if (role === 'lgu_encoder' && !lgu) return setError('Please select your LGU assignment.')

    const existing = findUserByEmail(email)
    if (existing) return setError('An account with this email already exists.')

    setLoading(true)

    setTimeout(() => {
      const newUser = {
        id: `u${Date.now()}`,
        email: email.trim(),
        name: name.trim(),
        role,
        lgu: role === 'lgu_encoder' ? lgu : undefined,
        active: true,
        createdAt: new Date().toISOString().split('T')[0],
      }

      addUser(newUser)
      login({ id: newUser.id, email: newUser.email, name: newUser.name, role: newUser.role, lgu: newUser.lgu })
      setSuccess(true)

      setTimeout(() => {
        navigate({ to: '/' })
      }, 1500)
    }, 800)
  }

  const ROLES: { value: UserRole; label: string; description: string }[] = [
    { value: 'viewer', label: 'Viewer', description: 'View projects and reports' },
    { value: 'lgu_encoder', label: 'LGU Encoder', description: 'Encode project updates for your LGU' },
    { value: 'dilg_monitor', label: 'DILG Monitor', description: 'Monitor all projects across LGUs' },
  ]

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-900 via-blue-800 to-blue-700 flex flex-col">
      {/* Header banner */}
      <div className="bg-blue-950/50 text-white text-center py-3 px-4 text-xs">
        <p className="font-medium">Republic of the Philippines &nbsp;|&nbsp; Department of the Interior and Local Government &nbsp;|&nbsp; Region I – Ilocos Norte</p>
      </div>

      <div className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md">
          {/* Logo */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-20 h-20 bg-white rounded-2xl shadow-xl mb-4">
              <Activity className="w-10 h-10 text-blue-800" />
            </div>
            <h1 className="text-3xl font-bold text-white">SUKIMATAN AI</h1>
            <p className="text-blue-200 text-sm mt-1 leading-relaxed px-4">
              Smart Unified Knowledge-based Infrastructure<br />Monitoring and Tracking AI Network
            </p>
          </div>

          {/* Register card */}
          <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
            <div className="bg-blue-800 px-6 py-4">
              <h2 className="text-white font-semibold text-lg">Create Account</h2>
              <p className="text-blue-200 text-sm">Register to access the SUKIMATAN AI platform</p>
            </div>
            <div className="p-6">
              {success ? (
                <div className="text-center py-6">
                  <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">Registration Successful!</h3>
                  <p className="text-gray-600 text-sm">Redirecting to dashboard...</p>
                </div>
              ) : (
                <form onSubmit={handleRegister} className="space-y-4">
                  {/* Full Name */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Juan dela Cruz"
                        className="w-full pl-9 pr-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                      />
                    </div>
                  </div>

                  {/* Email */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Email Address</label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="yourname@example.gov.ph"
                        className="w-full pl-9 pr-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                        autoComplete="email"
                      />
                    </div>
                  </div>

                  {/* Password */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
                    <div className="relative">
                      <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimum 6 characters"
                        className="w-full pl-9 pr-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                        autoComplete="new-password"
                      />
                    </div>
                  </div>

                  {/* Confirm Password */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Confirm Password</label>
                    <div className="relative">
                      <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter your password"
                        className="w-full pl-9 pr-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                        autoComplete="new-password"
                      />
                    </div>
                  </div>

                  {/* Role */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value as UserRole)}
                      className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm bg-white"
                    >
                      {ROLES.map((r) => (
                        <option key={r.value} value={r.value}>
                          {r.label} – {r.description}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* LGU (conditional) */}
                  {role === 'lgu_encoder' && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">LGU Assignment</label>
                      <div className="relative">
                        <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <select
                          value={lgu}
                          onChange={(e) => setLgu(e.target.value)}
                          className="w-full pl-9 pr-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm bg-white"
                        >
                          <option value="">Select your LGU</option>
                          {ILOCOS_NORTE_LGUS.map((l) => (
                            <option key={l} value={l}>{l}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  {/* Error */}
                  {error && (
                    <div className="flex items-center gap-2 text-red-600 bg-red-50 border border-red-200 rounded-lg p-3 text-sm">
                      <AlertCircle className="w-4 h-4 flex-shrink-0" />
                      {error}
                    </div>
                  )}

                  {/* Submit */}
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full flex items-center justify-center gap-2 bg-blue-800 hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-semibold py-2.5 px-4 rounded-lg transition-colors"
                  >
                    {loading ? 'Creating Account...' : <>Create Account <ArrowRight className="w-4 h-4" /></>}
                  </button>

                  {/* Login link */}
                  <p className="text-center text-sm text-gray-600">
                    Already have an account?{' '}
                    <Link to="/login" className="text-blue-700 font-medium hover:underline">
                      Sign In
                    </Link>
                  </p>
                </form>
              )}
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
