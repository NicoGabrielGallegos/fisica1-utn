/** Number formatting shared by the simulations. */

/** Plain-text number rounded to `cifras` significant figures, for inputs. */
export function formatearSignificativas(valor: number, cifras = 4): string {
  if (!Number.isFinite(valor)) return '—'
  return Number(valor.toPrecision(cifras)).toString()
}

/**
 * LaTeX number with `cifras` significant figures, switching to scientific
 * notation (`1.2 \times 10^{-4}`) when it's very small or very large.
 */
export function numeroLatex(valor: number, cifras = 4): string {
  if (!Number.isFinite(valor)) return '—'
  if (valor === 0) return '0'
  const exponente = Math.floor(Math.log10(Math.abs(valor)))
  if (exponente >= -3 && exponente < 6) return formatearSignificativas(valor, cifras)
  const mantisa = Number((valor / 10 ** exponente).toPrecision(cifras))
  // Rounding can push the mantissa to 10 (9.9999 → 10): renormalize.
  if (Math.abs(mantisa) >= 10) return `${mantisa / 10} \\times 10^{${exponente + 1}}`
  return `${mantisa} \\times 10^{${exponente}}`
}
