import type { DatosCuerpo, DatosEje, DatosTramo, Eje, Variable } from './motor'

/**
 * The data sheet of a body in 1D, as the simulation shows it: the starting
 * instant (t, x, v) and, per segment, its own quantities (a, Δt, Δx) plus the
 * instant it ends at. Every engine variable appears exactly once: a
 * segment's start is the previous one's end (see notacion.ts), so continuity
 * can never be contradicted from here.
 *
 * Each cell is either a datum (it has a value) or left for the engine.
 */

export type CampoInstante = 't' | 'x' | 'v'
export type CampoTramo = 'a' | 'dt' | 'dx'
export type Campo = CampoInstante | CampoTramo

export const CAMPOS_INSTANTE: readonly CampoInstante[] = ['t', 'x', 'v']
export const CAMPOS_TRAMO: readonly CampoTramo[] = ['a', 'dt', 'dx']

export interface PlanillaTramo {
  /** a, Δt, Δx of the segment and t, x, v of the instant it ends at. */
  datos: Partial<Record<Campo, number>>
  /** Which root to use if Δt comes out of a quadratic. */
  raiz?: number
}

export interface Planilla {
  inicio: Partial<Record<CampoInstante, number>>
  tramos: PlanillaTramo[]
}

/** Instant `indice` (0 = start, k = end of segment k) or the k-th segment (from 0). */
export type Celda = { instante: number; campo: CampoInstante } | { tramo: number; campo: CampoTramo }

export function esCampoInstante(campo: Campo): campo is CampoInstante {
  return campo === 't' || campo === 'x' || campo === 'v'
}

export function celda(fila: number, campo: Campo): Celda {
  return esCampoInstante(campo) ? { instante: fila + 1, campo } : { tramo: fila, campo }
}

export function claveCelda(c: Celda): string {
  return 'instante' in c ? `i${c.instante}.${c.campo}` : `k${c.tramo}.${c.campo}`
}

export function leerCelda(p: Planilla, c: Celda): number | undefined {
  if ('instante' in c) return c.instante === 0 ? p.inicio[c.campo] : p.tramos[c.instante - 1]?.datos[c.campo]
  return p.tramos[c.tramo]?.datos[c.campo]
}

/** Sets a cell's value, or turns it back into an unknown with `undefined`. */
export function escribirCelda(p: Planilla, c: Celda, valor: number | undefined): Planilla {
  const con = <T extends string>(datos: Partial<Record<T, number>>, campo: T) => {
    const copia = { ...datos }
    if (valor === undefined) delete copia[campo]
    else copia[campo] = valor
    return copia
  }
  if ('instante' in c && c.instante === 0) return { ...p, inicio: con(p.inicio, c.campo) }
  const indice = 'instante' in c ? c.instante - 1 : c.tramo
  return {
    ...p,
    tramos: p.tramos.map((t, i) => (i === indice ? { ...t, datos: con(t.datos, c.campo) } : t)),
  }
}

const MAGNITUD_INICIO = { t: 't0', x: 'x0', v: 'v0' } as const
const MAGNITUD_FIN = { t: 'tf', x: 'xf', v: 'vf' } as const

export function variableDeCelda(c: Celda, eje: Eje = 'x'): Variable {
  if ('instante' in c) {
    if (c.instante === 0) {
      const magnitud = MAGNITUD_INICIO[c.campo]
      return magnitud === 't0' ? { tramo: 0, magnitud } : { tramo: 0, eje, magnitud }
    }
    const magnitud = MAGNITUD_FIN[c.campo]
    return magnitud === 'tf' ? { tramo: c.instante - 1, magnitud } : { tramo: c.instante - 1, eje, magnitud }
  }
  return c.campo === 'dt' ? { tramo: c.tramo, magnitud: 'dt' } : { tramo: c.tramo, eje, magnitud: c.campo }
}

/** The cell that shows a variable: a segment's start is shown as the previous segment's end. */
export function celdaDeVariable(v: Variable): Celda {
  switch (v.magnitud) {
    case 't0':
      return { instante: v.tramo, campo: 't' }
    case 'x0':
      return { instante: v.tramo, campo: 'x' }
    case 'v0':
      return { instante: v.tramo, campo: 'v' }
    case 'tf':
      return { instante: v.tramo + 1, campo: 't' }
    case 'xf':
      return { instante: v.tramo + 1, campo: 'x' }
    case 'vf':
      return { instante: v.tramo + 1, campo: 'v' }
    default:
      return { tramo: v.tramo, campo: v.magnitud }
  }
}

/** The engine's input for a sheet, along axis `eje`. */
export function datosDePlanilla(p: Planilla, eje: Eje = 'x'): DatosCuerpo {
  const tramos: DatosTramo[] = p.tramos.map((t, i) => {
    const ejeDatos: DatosEje = { a: t.datos.a, dx: t.datos.dx, xf: t.datos.x, vf: t.datos.v }
    if (i === 0) Object.assign(ejeDatos, { x0: p.inicio.x, v0: p.inicio.v })
    return {
      t0: i === 0 ? p.inicio.t : undefined,
      tf: t.datos.t,
      dt: t.datos.dt,
      ejes: { [eje]: sinIndefinidos(ejeDatos) },
      raiz: t.raiz,
    }
  })
  return { ejes: [eje], tramos }
}

function sinIndefinidos<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T
}

/** How many data a 1D sheet needs to determine the motion: 3 for the start and 2 per segment. */
export function datosNecesarios(p: Planilla): number {
  return 3 + 2 * p.tramos.length
}

export function cantidadDeDatos(p: Planilla): number {
  return Object.keys(p.inicio).length + p.tramos.reduce((s, t) => s + Object.keys(t.datos).length, 0)
}
