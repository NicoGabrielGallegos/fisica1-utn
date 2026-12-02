import type { Marcador } from './formulas'
import type { Eje, Variable } from './motor'

/**
 * How the engine's variables are written. The ends of the segments are
 * numbered instants, as in textbooks: segment k (from 1) goes from instant
 * k − 1 to instant k, so x_1 is both "where segment 1 ends" and "where segment
 * 2 starts" and continuity needs no notation of its own. With a single segment
 * the instants are 0 and f instead.
 *
 * Per-segment quantities (a, Δt, Δx) carry the segment's number, or nothing
 * with a single segment. In 2D velocities and accelerations add the axis
 * (v_{0y}, a_x).
 */

export interface Notacion {
  nTramos: number
  /** Whether velocities and accelerations carry the axis letter (2D). */
  conEje: boolean
}

/** The instant a start/end variable refers to: segment k's start is instant k, its end instant k + 1. */
export function instanteDe(v: Variable): number | null {
  switch (v.magnitud) {
    case 't0':
    case 'x0':
    case 'v0':
      return v.tramo
    case 'tf':
    case 'xf':
    case 'vf':
      return v.tramo + 1
    default:
      return null
  }
}

function subindiceInstante(i: number, n: number): string {
  if (n === 1) return i === 0 ? '0' : 'f'
  return String(i)
}

/** LaTeX symbol of a variable, e.g. `x_1`, `v_{0y}`, `\Delta t_2`. */
export function simboloDe(v: Variable, notacion: Notacion): string {
  const { nTramos, conEje } = notacion
  const eje: Eje = v.eje ?? 'x'
  const ejeSub = conEje ? eje : ''
  const i = instanteDe(v)
  if (i !== null) {
    const sub = subindiceInstante(i, nTramos)
    if (v.magnitud === 't0' || v.magnitud === 'tf') return `t_{${sub}}`
    if (v.magnitud === 'v0' || v.magnitud === 'vf') return `v_{${sub}${ejeSub}}`
    return `${eje}_{${sub}}`
  }
  const tramo = nTramos > 1 ? String(v.tramo + 1) : ''
  switch (v.magnitud) {
    case 'a': {
      const sub = `${tramo}${ejeSub}`
      return sub ? `a_{${sub}}` : 'a'
    }
    case 'dt':
      return tramo ? `\\Delta t_{${tramo}}` : '\\Delta t'
    default:
      return tramo ? `\\Delta ${eje}_{${tramo}}` : `\\Delta ${eje}`
  }
}

/** The variable a formula placeholder stands for, inside a given segment and axis. */
export function variableDeMarcador(m: Marcador, tramo: number, eje: Eje): Variable {
  if (m === 't0' || m === 'tf' || m === 'dt') return { tramo, magnitud: m }
  return { tramo, eje, magnitud: m }
}

/** SI unit (LaTeX) of a variable. */
export function unidadSIDe(v: Variable): string {
  switch (v.magnitud) {
    case 't0':
    case 'tf':
    case 'dt':
      return '\\text{s}'
    case 'v0':
    case 'vf':
      return '\\text{m/s}'
    case 'a':
      return '\\text{m/s}^2'
    default:
      return '\\text{m}'
  }
}
