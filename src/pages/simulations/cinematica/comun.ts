import type { Resolucion } from '../../../lib/cinematica/motor'
import type { Movimiento } from '../../../lib/cinematica/movimiento'
import { simboloDe, type Notacion } from '../../../lib/cinematica/notacion'
import { celdaDeVariable, claveCelda, variableDeCelda, type Planilla } from '../../../lib/cinematica/planilla'

/** What the kinematics simulations share: bodies, their names and the boxes under the scene. */

export interface CuerpoSim {
  id: string
  nombre: string
  /** Index into COLORES_CUERPOS. */
  color: number
  planilla: Planilla
}

/** The part of a simulation's state that undo/redo covers. */
export interface Modelo {
  cuerpos: CuerpoSim[]
}

export const NOMBRES = ['A', 'B', 'C', 'D']
export const MAXIMO_CUERPOS = NOMBRES.length
export const VELOCIDADES_RELOJ = [0.1, 0.25, 0.5, 1, 2, 5, 10, 50]

export const CAJA = 'rounded-lg border border-neutral-200 p-5 dark:border-neutral-700'
export const ROTULO = 'text-xs font-semibold tracking-wide text-neutral-500 uppercase dark:text-neutral-400'

export function modeloDe(planillas: Planilla[]): Modelo {
  return { cuerpos: planillas.map((planilla, i) => ({ id: `cuerpo-${i + 1}`, nombre: NOMBRES[i], color: i, planilla })) }
}

/** Why a body can't be simulated yet, or null if it can. */
export function estadoDe(resolucion: Resolucion, movimiento: Movimiento | null): string | null {
  if (movimiento) return null
  return resolucion.problemas.length > 0 ? 'datos incompatibles' : 'faltan datos'
}

/** The symbols of the variables still unknown, once each (a segment's end and the next one's start are one cell). */
export function simbolosQueFaltan(resolucion: Resolucion, notacion: Notacion): string[] {
  return [
    ...new Map(
      resolucion.faltan.map((v) => {
        const celda = celdaDeVariable(v)
        return [claveCelda(celda), simboloDe(variableDeCelda(celda), notacion)] as const
      }),
    ).values(),
  ]
}

const SUBINDICES = '₀₁₂₃₄₅₆₇₈₉'

/** Plain-text subscript of instant i ("₀", "₁"… or "f" with a single segment), for SVG labels. */
export function subindiceTexto(i: number, nTramos: number): string {
  if (nTramos === 1) return i === 0 ? '₀' : 'f'
  return String(i)
    .split('')
    .map((d) => SUBINDICES[Number(d)])
    .join('')
}
