import { useRef } from 'react'

interface OtpInputProps {
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  label?: string
}

export function OtpInput({ value, onChange, disabled, label = 'Six-digit verification code' }: OtpInputProps) {
  const refs = useRef<Array<HTMLInputElement | null>>([])
  const digits = Array.from({ length: 6 }, (_, index) => value[index] || '')

  const update = (index: number, digit: string) => {
    const next = [...digits]
    next[index] = digit.replace(/\D/g, '').slice(-1)
    onChange(next.join('').slice(0, 6))
    if (next[index] && index < 5) refs.current[index + 1]?.focus()
  }

  return (
    <fieldset>
      <legend className="mb-3 text-sm font-semibold text-slate-800">{label}</legend>
      <div className="grid grid-cols-6 gap-2 sm:gap-3" onPaste={(event) => {
        const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
        if (!pasted) return
        event.preventDefault()
        onChange(pasted)
        refs.current[Math.min(pasted.length, 6) - 1]?.focus()
      }}>
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(element) => { refs.current[index] = element }}
            aria-label={`Digit ${index + 1} of 6`}
            inputMode="numeric"
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            maxLength={1}
            value={digit}
            disabled={disabled}
            onChange={(event) => update(index, event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Backspace' && !digit && index > 0) refs.current[index - 1]?.focus()
              if (event.key === 'ArrowLeft' && index > 0) refs.current[index - 1]?.focus()
              if (event.key === 'ArrowRight' && index < 5) refs.current[index + 1]?.focus()
            }}
            className="aspect-square min-w-0 rounded-xl border border-slate-300 bg-white text-center font-mono text-xl font-bold text-slate-900 outline-none transition focus:border-teal-700 focus:ring-4 focus:ring-teal-700/10 disabled:bg-slate-100 sm:text-2xl"
          />
        ))}
      </div>
    </fieldset>
  )
}
