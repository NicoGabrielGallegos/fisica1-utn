import { UNIT_OPTIONS, type UnitKind } from '../../lib/units'

/**
 * Unit picker for a quantity. A native <select> on purpose: KaTeX can't render
 * inside <option>, which is the one accepted exception to "math goes through
 * KaTeX".
 */
export default function UnitSelect({
  kind,
  value,
  onChange,
  ariaLabel,
}: {
  kind: UnitKind
  value: string
  onChange: (unit: string) => void
  ariaLabel: string
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={ariaLabel}
      className="rounded-md border border-neutral-300 bg-white px-2 py-2 text-sm text-neutral-700 dark:border-neutral-600 dark:bg-neutral-900 dark:text-neutral-300"
    >
      {UNIT_OPTIONS[kind].map((option) => (
        <option key={option} value={option}>
          {option}
        </option>
      ))}
    </select>
  )
}
