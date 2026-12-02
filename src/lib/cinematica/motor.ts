import {
  MAGNITUDES,
  resolverBloque,
  residuosBloque,
  type Magnitud,
  type MotivoSinSolucion,
  type ValoresBloque,
} from './bloque'
import type { FormulaId } from './formulas'

/**
 * Kinematics engine: a body is a chain of segments with constant acceleration
 * (see docs/cinematica.md). Given whatever data the user fixed, it solves
 * every other variable by propagation — sums, continuity between segments and
 * MRUV blocks — and reports what's missing or contradictory.
 */

export type Eje = 'x' | 'y'

export type MagnitudTiempo = 't0' | 'tf' | 'dt'
/** Per-axis quantities. `x0`, `xf`, `dx` are the coordinate along that axis, whichever it is. */
export type MagnitudEje = 'x0' | 'xf' | 'dx' | 'v0' | 'vf' | 'a'

const MAGNITUDES_EJE: readonly MagnitudEje[] = ['x0', 'xf', 'dx', 'v0', 'vf', 'a']
const MAGNITUDES_TIEMPO: readonly MagnitudTiempo[] = ['t0', 'tf', 'dt']

export type DatosEje = Partial<Record<MagnitudEje, number>>

export interface DatosTramo {
  t0?: number
  tf?: number
  dt?: number
  ejes: Partial<Record<Eje, DatosEje>>
  /** Which root to use if this segment's Δt comes out of a quadratic (index among the valid ones, ascending). */
  raiz?: number
}

export interface DatosCuerpo {
  ejes: readonly Eje[]
  tramos: DatosTramo[]
}

export type Variable =
  | { tramo: number; eje?: undefined; magnitud: MagnitudTiempo }
  | { tramo: number; eje: Eje; magnitud: MagnitudEje }

export interface Paso {
  variable: Variable
  valor: number
  formula: FormulaId
  /** For a continuity step, the variable of the neighboring segment the value came from. */
  desde?: Variable
  /** For a step from an MRUV block, the block's axis (a Δt has no axis of its own, but its formula does). */
  eje?: Eje
  /** For a Δt from a quadratic: every valid root and which one was used. */
  raices?: number[]
  raizElegida?: number
}

export type Problema =
  /** Every variable of a relation is known but it doesn't hold: the data is overdetermined and inconsistent. */
  | { tipo: 'contradiccion'; formula: FormulaId; variables: Variable[] }
  /** A block has no solution with the data it was given. */
  | { tipo: 'sin-solucion'; tramo: number; eje: Eje; motivo: MotivoSinSolucion }
  /** A segment with a negative duration. */
  | { tipo: 'tiempo-negativo'; tramo: number }

export interface ValoresTramo {
  t0?: number
  tf?: number
  dt?: number
  ejes: Partial<Record<Eje, DatosEje>>
}

export interface Resolucion {
  /** Every value known after solving, given or computed, per segment. */
  tramos: ValoresTramo[]
  /** Whether each known value was given by the user or computed. */
  origen: (variable: Variable) => 'dato' | 'calculado' | undefined
  /** The computed values in the order they were found. */
  pasos: Paso[]
  problemas: Problema[]
  /** Variables still unknown when propagation stopped. */
  faltan: Variable[]
  /** Everything known and nothing contradictory: the motion is fully described. */
  completo: boolean
}

/** Relative tolerance for "this relation holds". Loose enough for values typed with a few decimals. */
export const TOLERANCIA = 1e-6

function clave(v: Variable): string {
  return v.eje === undefined ? `${v.tramo}.${v.magnitud}` : `${v.tramo}.${v.eje}.${v.magnitud}`
}

type Relacion =
  /** c = a + b */
  | { tipo: 'suma'; a: Variable; b: Variable; c: Variable; formulas: { a: FormulaId; b: FormulaId; c: FormulaId } }
  | { tipo: 'continuidad'; antes: Variable; despues: Variable }
  | { tipo: 'bloque'; tramo: number; eje: Eje; variables: Record<Magnitud, Variable> }

/** The relations that tie a body's variables together. */
function relacionesDe(cuerpo: DatosCuerpo): Relacion[] {
  const relaciones: Relacion[] = []
  cuerpo.tramos.forEach((_, i) => {
    relaciones.push({
      tipo: 'suma',
      a: { tramo: i, magnitud: 't0' },
      b: { tramo: i, magnitud: 'dt' },
      c: { tramo: i, magnitud: 'tf' },
      formulas: { a: 't0_tf_dt', b: 'dt_t0_tf', c: 'tf_t0_dt' },
    })
    if (i > 0) relaciones.push({ tipo: 'continuidad', antes: { tramo: i - 1, magnitud: 'tf' }, despues: { tramo: i, magnitud: 't0' } })
    for (const eje of cuerpo.ejes) {
      relaciones.push({
        tipo: 'suma',
        a: { tramo: i, eje, magnitud: 'x0' },
        b: { tramo: i, eje, magnitud: 'dx' },
        c: { tramo: i, eje, magnitud: 'xf' },
        formulas: { a: 'x0_xf_dx', b: 'dx_x0_xf', c: 'xf_x0_dx' },
      })
      if (i > 0) {
        relaciones.push({ tipo: 'continuidad', antes: { tramo: i - 1, eje, magnitud: 'xf' }, despues: { tramo: i, eje, magnitud: 'x0' } })
        relaciones.push({ tipo: 'continuidad', antes: { tramo: i - 1, eje, magnitud: 'vf' }, despues: { tramo: i, eje, magnitud: 'v0' } })
      }
      relaciones.push({
        tipo: 'bloque',
        tramo: i,
        eje,
        variables: {
          dx: { tramo: i, eje, magnitud: 'dx' },
          v0: { tramo: i, eje, magnitud: 'v0' },
          vf: { tramo: i, eje, magnitud: 'vf' },
          a: { tramo: i, eje, magnitud: 'a' },
          // Δt is per segment, shared by every axis: this is what couples them.
          dt: { tramo: i, magnitud: 'dt' },
        },
      })
    }
  })
  return relaciones
}

/** Every variable of a body, segment by segment. */
function variablesDe(cuerpo: DatosCuerpo): Variable[] {
  return cuerpo.tramos.flatMap((_, i) => [
    ...MAGNITUDES_TIEMPO.map((magnitud): Variable => ({ tramo: i, magnitud })),
    ...cuerpo.ejes.flatMap((eje) => MAGNITUDES_EJE.map((magnitud): Variable => ({ tramo: i, eje, magnitud }))),
  ])
}

export function resolverCuerpo(cuerpo: DatosCuerpo): Resolucion {
  const valores = new Map<string, number>()
  const origen = new Map<string, 'dato' | 'calculado'>()
  const pasos: Paso[] = []
  const problemas: Problema[] = []

  // The given data.
  cuerpo.tramos.forEach((tramo, i) => {
    for (const magnitud of MAGNITUDES_TIEMPO) {
      const valor = tramo[magnitud]
      if (valor !== undefined && Number.isFinite(valor)) {
        valores.set(clave({ tramo: i, magnitud }), valor)
        origen.set(clave({ tramo: i, magnitud }), 'dato')
      }
    }
    for (const eje of cuerpo.ejes) {
      for (const magnitud of MAGNITUDES_EJE) {
        const valor = tramo.ejes[eje]?.[magnitud]
        if (valor !== undefined && Number.isFinite(valor)) {
          valores.set(clave({ tramo: i, eje, magnitud }), valor)
          origen.set(clave({ tramo: i, eje, magnitud }), 'dato')
        }
      }
    }
  })

  const valor = (v: Variable) => valores.get(clave(v))
  const asignar = (paso: Paso) => {
    valores.set(clave(paso.variable), paso.valor)
    origen.set(clave(paso.variable), 'calculado')
    pasos.push(paso)
  }

  const relaciones = relacionesDe(cuerpo)
  /** Blocks that turned out to have no solution: they're reported once and not retried. */
  const fallidas = new Set<Relacion>()

  /** Applies a relation if it can determine something new. Returns whether it did. */
  function intentar(relacion: Relacion, permitirCuadratica: boolean): boolean {
    if (fallidas.has(relacion)) return false
    switch (relacion.tipo) {
      case 'continuidad': {
        const antes = valor(relacion.antes)
        const despues = valor(relacion.despues)
        if (antes !== undefined && despues === undefined) {
          asignar({ variable: relacion.despues, valor: antes, formula: 'continuidad', desde: relacion.antes })
          return true
        }
        if (despues !== undefined && antes === undefined) {
          asignar({ variable: relacion.antes, valor: despues, formula: 'continuidad', desde: relacion.despues })
          return true
        }
        return false
      }
      case 'suma': {
        const a = valor(relacion.a)
        const b = valor(relacion.b)
        const c = valor(relacion.c)
        if (a !== undefined && b !== undefined && c === undefined) {
          asignar({ variable: relacion.c, valor: sumar(a, b), formula: relacion.formulas.c })
        } else if (a !== undefined && c !== undefined && b === undefined) {
          asignar({ variable: relacion.b, valor: sumar(c, -a), formula: relacion.formulas.b })
        } else if (b !== undefined && c !== undefined && a === undefined) {
          asignar({ variable: relacion.a, valor: sumar(c, -b), formula: relacion.formulas.a })
        } else {
          return false
        }
        return true
      }
      case 'bloque': {
        const conocidos: ValoresBloque = {}
        for (const m of MAGNITUDES) {
          const x = valor(relacion.variables[m])
          if (x !== undefined) conocidos[m] = x
        }
        const resultado = resolverBloque(conocidos, {
          permitirCuadratica,
          raiz: cuerpo.tramos[relacion.tramo].raiz,
        })
        if (resultado.tipo === 'sin-solucion') {
          fallidas.add(relacion)
          problemas.push({ tipo: 'sin-solucion', tramo: relacion.tramo, eje: relacion.eje, motivo: resultado.motivo })
          return false
        }
        if (resultado.tipo === 'nada') return false
        for (const d of resultado.despejes) {
          asignar({
            variable: relacion.variables[d.magnitud],
            valor: d.valor,
            formula: d.formula,
            eje: relacion.eje,
            ...(d.raices && { raices: d.raices, raizElegida: d.raizElegida }),
          })
        }
        return true
      }
    }
  }

  // Propagate to a fixed point. Quadratics only when nothing linear is left,
  // and one at a time: choosing a root is a decision worth delaying, since a
  // later linear step may make it unnecessary.
  for (;;) {
    let avance = false
    for (const relacion of relaciones) if (intentar(relacion, false)) avance = true
    if (avance) continue
    for (const relacion of relaciones) {
      if (intentar(relacion, true)) {
        avance = true
        break
      }
    }
    if (!avance) break
  }

  // Check every fully known relation: with more data than needed it may not hold.
  for (const relacion of relaciones) {
    if (fallidas.has(relacion)) continue
    problemas.push(...contradicciones(relacion, valor))
  }
  cuerpo.tramos.forEach((_, i) => {
    const dt = valor({ tramo: i, magnitud: 'dt' })
    if (dt !== undefined && dt < 0) problemas.push({ tipo: 'tiempo-negativo', tramo: i })
  })

  const faltan = variablesDe(cuerpo).filter((v) => valor(v) === undefined)

  const tramos: ValoresTramo[] = cuerpo.tramos.map((_, i) => {
    const t: ValoresTramo = {
      t0: valor({ tramo: i, magnitud: 't0' }),
      tf: valor({ tramo: i, magnitud: 'tf' }),
      dt: valor({ tramo: i, magnitud: 'dt' }),
      ejes: {},
    }
    for (const eje of cuerpo.ejes) {
      const e: DatosEje = {}
      for (const magnitud of MAGNITUDES_EJE) {
        const x = valor({ tramo: i, eje, magnitud })
        if (x !== undefined) e[magnitud] = x
      }
      t.ejes[eje] = e
    }
    return t
  })

  return {
    tramos,
    origen: (v) => origen.get(clave(v)),
    pasos,
    problemas,
    faltan,
    completo: faltan.length === 0 && problemas.length === 0,
  }
}

/**
 * p + q, but exactly 0 when the result is only rounding noise of operands
 * that cancel (0.3 − 0.1 − 0.2). It matters: Δx = 0 means "back to the same
 * height", whose landing root must not lose to a spurious Δt ≈ 1e-16.
 */
function sumar(p: number, q: number): number {
  const r = p + q
  return Math.abs(r) <= 1e-12 * Math.max(Math.abs(p), Math.abs(q)) ? 0 : r
}

function cerca(a: number, b: number, escala: number): boolean {
  return Math.abs(a - b) <= TOLERANCIA * Math.max(escala, 1e-12)
}

function contradicciones(relacion: Relacion, valor: (v: Variable) => number | undefined): Problema[] {
  switch (relacion.tipo) {
    case 'continuidad': {
      const antes = valor(relacion.antes)
      const despues = valor(relacion.despues)
      if (antes === undefined || despues === undefined) return []
      return cerca(antes, despues, Math.max(Math.abs(antes), Math.abs(despues)))
        ? []
        : [{ tipo: 'contradiccion', formula: 'continuidad', variables: [relacion.antes, relacion.despues] }]
    }
    case 'suma': {
      const a = valor(relacion.a)
      const b = valor(relacion.b)
      const c = valor(relacion.c)
      if (a === undefined || b === undefined || c === undefined) return []
      return cerca(a + b, c, Math.max(Math.abs(a), Math.abs(b), Math.abs(c)))
        ? []
        : [{ tipo: 'contradiccion', formula: relacion.formulas.c, variables: [relacion.a, relacion.b, relacion.c] }]
    }
    case 'bloque': {
      const v: Partial<Record<Magnitud, number>> = {}
      for (const m of MAGNITUDES) v[m] = valor(relacion.variables[m])
      if (MAGNITUDES.some((m) => v[m] === undefined)) return []
      const r = residuosBloque(v as Record<Magnitud, number>)
      const { dx, v0, vf, a, dt } = relacion.variables
      const problemas: Problema[] = []
      if (r.velocidad > TOLERANCIA) problemas.push({ tipo: 'contradiccion', formula: 'vf_v0_a_dt', variables: [vf, v0, a, dt] })
      if (r.desplazamiento > TOLERANCIA) {
        problemas.push({ tipo: 'contradiccion', formula: 'dx_v0_a_dt', variables: [dx, v0, a, dt] })
      }
      return problemas
    }
  }
}
