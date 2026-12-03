import type { DatosCuerpo, DatosEje, DatosTramo, Eje, MagnitudEje, Problema, Variable } from './motor'

/**
 * The data sheet of a body, as the simulations show it: the starting instant
 * (t and, per axis, position and velocity) and, per segment, its own
 * quantities (Δt and, per axis, displacement and acceleration) plus the
 * instant it ends at. Every engine variable appears exactly once: a segment's
 * start is the previous one's end (see notacion.ts), so continuity can never
 * be contradicted from here.
 *
 * The same sheet serves 1D (only the x fields) and the vertical plane (x and
 * y). Each cell is either a datum (it has a value) or left for the engine.
 */

export type CampoInstante = 't' | 'x' | 'y' | 'vx' | 'vy'
export type CampoTramo = 'dt' | 'dx' | 'dy' | 'ax' | 'ay'
export type Campo = CampoInstante | CampoTramo

export interface PlanillaTramo {
  /** Δt, Δx, a… of the segment and t, x, v… of the instant it ends at. */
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

/** The engine quantity behind each field, and its axis (none for the times). */
const CAMPOS: Record<Campo, { eje?: Eje; inicio: string; fin?: string }> = {
  t: { inicio: 't0', fin: 'tf' },
  x: { eje: 'x', inicio: 'x0', fin: 'xf' },
  y: { eje: 'y', inicio: 'x0', fin: 'xf' },
  vx: { eje: 'x', inicio: 'v0', fin: 'vf' },
  vy: { eje: 'y', inicio: 'v0', fin: 'vf' },
  dt: { inicio: 'dt' },
  dx: { eje: 'x', inicio: 'dx' },
  dy: { eje: 'y', inicio: 'dx' },
  ax: { eje: 'x', inicio: 'a' },
  ay: { eje: 'y', inicio: 'a' },
}

/** Fields of an instant along the given axes: t, then positions, then velocities. */
export function camposInstante(ejes: readonly Eje[]): CampoInstante[] {
  return ['t', ...ejes, ...ejes.map((e) => `v${e}` as const)]
}

/** Fields of a segment along the given axes: Δt, then displacements, then accelerations. */
export function camposTramo(ejes: readonly Eje[]): CampoTramo[] {
  return ['dt', ...ejes.map((e) => `d${e}` as const), ...ejes.map((e) => `a${e}` as const)]
}

/** Value a cell starts with when it becomes a datum and the engine had no value for it. */
export function valorInicialDeCampo(campo: Campo): number {
  return campo === 'dt' ? 1 : 0
}

export function esCampoInstante(campo: Campo): campo is CampoInstante {
  return campo === 't' || campo === 'x' || campo === 'y' || campo === 'vx' || campo === 'vy'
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

function variable(tramo: number, eje: Eje | undefined, magnitud: string): Variable {
  return eje === undefined
    ? { tramo, magnitud: magnitud as 't0' | 'tf' | 'dt' }
    : { tramo, eje, magnitud: magnitud as MagnitudEje }
}

export function variableDeCelda(c: Celda): Variable {
  const { eje, inicio, fin } = CAMPOS[c.campo]
  if ('instante' in c) return c.instante === 0 ? variable(0, eje, inicio) : variable(c.instante - 1, eje, fin!)
  return variable(c.tramo, eje, inicio)
}

/** The cell that shows a variable: a segment's start is shown as the previous segment's end. */
export function celdaDeVariable(v: Variable): Celda {
  const campo = (Object.keys(CAMPOS) as Campo[]).find((c) => {
    const { eje, inicio, fin } = CAMPOS[c]
    return eje === v.eje && (inicio === v.magnitud || fin === v.magnitud)
  })!
  if (esCampoInstante(campo)) {
    const esInicio = CAMPOS[campo].inicio === v.magnitud
    return { instante: esInicio ? v.tramo : v.tramo + 1, campo }
  }
  return { tramo: v.tramo, campo }
}

/** The engine's input for a sheet, along the given axes. */
export function datosDePlanilla(p: Planilla, ejes: readonly Eje[] = ['x']): DatosCuerpo {
  const tramos: DatosTramo[] = p.tramos.map((t, i) => {
    const porEje: Partial<Record<Eje, DatosEje>> = {}
    for (const eje of ejes) {
      const datos: DatosEje = {
        a: t.datos[`a${eje}`],
        dx: t.datos[`d${eje}`],
        xf: t.datos[eje],
        vf: t.datos[`v${eje}`],
      }
      if (i === 0) Object.assign(datos, { x0: p.inicio[eje], v0: p.inicio[`v${eje}`] })
      porEje[eje] = sinIndefinidos(datos)
    }
    return {
      t0: i === 0 ? p.inicio.t : undefined,
      tf: t.datos.t,
      dt: t.datos.dt,
      ejes: porEje,
      raiz: t.raiz,
    }
  })
  return { ejes, tramos }
}

function sinIndefinidos<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T
}

/**
 * How many data a sheet needs to determine the motion: the start time plus
 * position and velocity per axis, and per segment its Δt plus one more datum
 * per axis (each axis's MRUV block has two equations for three unknowns).
 * 1D: 3 + 2 per segment; 2D: 5 + 3 per segment.
 */
export function datosNecesarios(p: Planilla, nEjes = 1): number {
  return 1 + 2 * nEjes + (1 + nEjes) * p.tramos.length
}

export function cantidadDeDatos(p: Planilla): number {
  return Object.keys(p.inicio).length + p.tramos.reduce((s, t) => s + Object.keys(t.datos).length, 0)
}

/** The cells to highlight for a problem of the engine. */
export function celdasDeProblema(p: Problema): string[] {
  switch (p.tipo) {
    case 'contradiccion':
      return p.variables.map((v) => claveCelda(celdaDeVariable(v)))
    case 'tiempo-negativo':
      return [claveCelda({ tramo: p.tramo, campo: 'dt' })]
    case 'sin-solucion':
      return []
  }
}
