import { Activity, Database, LockKeyhole, ShieldCheck } from 'lucide-react'

export function AuthBrandPanel({ compact = false }: { compact?: boolean }) {
  return (
    <aside className={`relative overflow-hidden bg-[#123c52] text-white ${compact ? 'px-6 py-7 lg:px-9' : 'min-h-full px-7 py-10 lg:px-12 lg:py-14'}`}>
      <div className="auth-grid absolute inset-0 opacity-20" />
      <div className="absolute -right-24 top-1/3 h-72 w-72 rounded-full border border-white/10" />
      <div className="relative flex h-full flex-col justify-between gap-12">
        <div>
          <div className="mb-8 flex items-center gap-3">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#f1b24b] text-[#123c52] shadow-lg"><Activity className="h-6 w-6" /></span>
            <div><p className="font-display text-xl font-bold tracking-tight">SUKIMATAN AI</p><p className="text-xs uppercase tracking-[0.2em] text-sky-100/70">DILG Ilocos Norte</p></div>
          </div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.22em] text-[#f1b24b]">Protected public service access</p>
          <h1 className="font-display max-w-xl text-3xl font-bold leading-tight sm:text-4xl">Identity verification built for accountable government work.</h1>
          {!compact && <p className="mt-5 max-w-lg text-sm leading-7 text-sky-50/75">Your account is activated only after email and Philippine mobile verification. Security events are monitored and recorded to protect public-sector information.</p>}
        </div>
        {!compact && <div className="grid gap-3 text-sm sm:grid-cols-3 lg:grid-cols-1">
          {[['Encrypted records', Database], ['Multi-factor verification', ShieldCheck], ['Secure session controls', LockKeyhole]].map(([label, Icon]) => (
            <div key={String(label)} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 backdrop-blur"><Icon className="h-4 w-4 text-[#f1b24b]" /><span>{String(label)}</span></div>
          ))}
        </div>}
      </div>
    </aside>
  )
}
