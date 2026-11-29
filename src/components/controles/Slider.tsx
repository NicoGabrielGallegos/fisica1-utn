/**
 * Range slider over [min, max]. With `log`, the thumb moves on a logarithmic
 * scale, for quantities spanning several orders of magnitude (mass, density).
 * A linear slider moves in steps of `paso` (default: 1/1000 of the range).
 */

const PASOS_LOG = 1000

export default function Slider({
  value,
  min,
  max,
  onChange,
  ariaLabel,
  log = false,
  paso,
  disabled = false,
}: {
  value: number
  min: number
  max: number
  onChange: (value: number) => void
  ariaLabel: string
  log?: boolean
  paso?: number
  disabled?: boolean
}) {
  const clase = 'w-full accent-sky-600 disabled:cursor-not-allowed disabled:opacity-50'

  if (!log) {
    return (
      <input
        type="range"
        min={min}
        max={max}
        step={paso ?? (max - min) / 1000}
        value={Math.min(max, Math.max(min, value))}
        disabled={disabled}
        aria-label={ariaLabel}
        onChange={(e) => onChange(Number(e.target.value))}
        className={clase}
      />
    )
  }

  const posicion = (PASOS_LOG * Math.log(value / min)) / Math.log(max / min)
  return (
    <input
      type="range"
      min={0}
      max={PASOS_LOG}
      step={1}
      value={Math.round(Math.min(PASOS_LOG, Math.max(0, posicion)))}
      disabled={disabled}
      aria-label={ariaLabel}
      onChange={(e) => onChange(min * (max / min) ** (Number(e.target.value) / PASOS_LOG))}
      className={clase}
    />
  )
}
