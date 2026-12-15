import { Check, Circle } from 'lucide-react'

export const passwordRules = [
  { label: 'At least 12 characters', test: (value: string) => value.length >= 12 },
  { label: 'One uppercase letter', test: (value: string) => /[A-Z]/.test(value) },
  { label: 'One lowercase letter', test: (value: string) => /[a-z]/.test(value) },
  { label: 'One number', test: (value: string) => /\d/.test(value) },
  { label: 'One special character', test: (value: string) => /[^A-Za-z0-9]/.test(value) },
]

export function PasswordStrength({ password }: { password: string }) {
  const score = passwordRules.filter((rule) => rule.test(password)).length
  const labels = ['Not set', 'Very weak', 'Weak', 'Fair', 'Strong', 'Excellent']
  const colors = ['bg-slate-200', 'bg-rose-500', 'bg-orange-500', 'bg-amber-500', 'bg-teal-600', 'bg-emerald-600']
  return (
    <div className="mt-3 rounded-xl bg-slate-50 p-4" aria-live="polite">
      <div className="mb-2 flex items-center justify-between text-xs font-semibold">
        <span className="text-slate-600">Password strength</span>
        <span className="text-slate-800">{labels[score]}</span>
      </div>
      <div className="mb-3 grid grid-cols-5 gap-1" aria-hidden="true">
        {passwordRules.map((_, index) => <span key={index} className={`h-1.5 rounded-full ${index < score ? colors[score] : 'bg-slate-200'}`} />)}
      </div>
      <ul className="grid gap-1.5 text-xs sm:grid-cols-2">
        {passwordRules.map((rule) => {
          const passed = rule.test(password)
          return <li key={rule.label} className={`flex items-center gap-2 ${passed ? 'text-emerald-700' : 'text-slate-500'}`}>
            {passed ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Circle className="h-3.5 w-3.5" aria-hidden="true" />}
            {rule.label}
          </li>
        })}
      </ul>
    </div>
  )
}
