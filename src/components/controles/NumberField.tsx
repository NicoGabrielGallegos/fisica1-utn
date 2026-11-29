import { useState } from 'react'
import { formatearSignificativas } from '../../lib/formato'

/**
 * Numeric input bound to a value that can also change from elsewhere (a
 * slider, or a quantity recalculated from others). While focused it keeps the
 * user's raw text so typing "0." or clearing the field doesn't get clobbered;
 * each valid positive number is committed live, and on blur the field shows
 * the actual (possibly clamped) value again.
 */
export default function NumberField({
  value,
  onChange,
  ariaLabel,
  disabled = false,
  autoFocus = false,
  permitirNegativos = false,
}: {
  value: number
  onChange: (value: number) => void
  ariaLabel: string
  disabled?: boolean
  autoFocus?: boolean
  /** Accept zero and negative values (e.g. positions); otherwise only positive ones. */
  permitirNegativos?: boolean
}) {
  const [borrador, setBorrador] = useState<string | null>(null)

  return (
    <input
      type="number"
      step="any"
      min={permitirNegativos ? undefined : 0}
      value={borrador ?? formatearSignificativas(value)}
      disabled={disabled}
      autoFocus={autoFocus}
      aria-label={ariaLabel}
      onFocus={() => setBorrador(formatearSignificativas(value))}
      onBlur={() => setBorrador(null)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
      }}
      onChange={(e) => {
        setBorrador(e.target.value)
        const parsed = Number.parseFloat(e.target.value)
        if (Number.isFinite(parsed) && (permitirNegativos || parsed > 0)) onChange(parsed)
      }}
      className="w-full min-w-0 rounded-md border border-neutral-300 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50 dark:border-neutral-600 dark:bg-neutral-900"
    />
  )
}
