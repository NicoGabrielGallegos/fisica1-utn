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

/**
 * Rounding noise to zero (a body that lands where it started ends at
 * y = −1.4·10⁻¹⁴, not 0): for values shown, never for computing.
 */
export function sinRuido(v: number): number {
  return Math.abs(v) < 1e-9 ? 0 : v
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

/** What the scene shows of a body, set from its side panel. Not part of undo: it's how you look, not the problem. */
export interface Visibles {
  /** Velocity arrow at the clock's time. */
  velocidad: boolean
  /** Launch arrow v₀ (draggable when its components are data). */
  velocidadInicial: boolean
  /** Dashed x and y components of both velocity arrows. */
  componentes: boolean
  aceleracion: boolean
  /** Local maxima and minima of the height, as dots with their coordinates on hover. */
  extremos: boolean
  /** Instants of the path marked with their coordinates (see PanelRecorrido): 'instante-<i>'. */
  destacados: string[]
}

export const VISIBLES_INICIALES: Visibles = {
  velocidad: true,
  velocidadInicial: true,
  componentes: false,
  aceleracion: true,
  extremos: false,
  destacados: [],
}

export interface PuntoDelRecorrido {
  /** Key in Visibles.destacados. */
  clave: string
  titulo: string
  /** LaTeX symbol of its time (t_0, t_1, t_f…). */
  simboloT: string
  t: number
}

/** The instants of a path, in time order: the start, the end of each segment and the end. */
export function puntosDelRecorrido(m: Movimiento): PuntoDelRecorrido[] {
  const n = m.tramos.length
  const sub = (i: number) => (n === 1 ? (i === 0 ? '0' : 'f') : String(i))
  return [m.t0, ...m.tramos.map((tr) => tr.tf)].map((t, i) => ({
    clave: `instante-${i}`,
    titulo: i === 0 ? 'Inicio' : i === n ? 'Final' : `Fin del tramo ${i}`,
    simboloT: `t_{${sub(i)}}`,
    t,
  }))
}
