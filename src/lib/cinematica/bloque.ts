import type { FormulaId } from './formulas'

/**
 * One MRUV block: a single axis of a single segment. Five quantities tied by
 * two equations,
 *
 *   v_f = v_0 + a·Δt
 *   Δx  = v_0·Δt + ½·a·Δt²
 *
 * so any three of them determine the other two. This module only knows about
 * one block; chaining blocks together is the engine's job (motor.ts).
 */
export type Magnitud = 'dx' | 'v0' | 'vf' | 'a' | 'dt'

export const MAGNITUDES: readonly Magnitud[] = ['dx', 'v0', 'vf', 'a', 'dt']

export type ValoresBloque = Partial<Record<Magnitud, number>>

export interface Despeje {
  magnitud: Magnitud
  valor: number
  formula: FormulaId
  /** When Δt came out of a quadratic: every valid root, ascending, and which one was used. */
  raices?: number[]
  raizElegida?: number
}

/** Why a block has no solution with the data it was given. */
export type MotivoSinSolucion =
  /** The body never reaches the requested position (or velocity) moving forward in time. */
  | 'no-alcanza'
  /** The data forces a negative duration. */
  | 'tiempo-negativo'
  /** The data contradicts itself before the remaining unknowns can even be solved (e.g. a = 0 with v_0 ≠ v_f). */
  | 'incompatible'

export type ResultadoBloque =
  | { tipo: 'despejes'; despejes: Despeje[] }
  /** Not enough data yet, or only a quadratic is left and it isn't allowed in this pass. */
  | { tipo: 'nada' }
  | { tipo: 'sin-solucion'; motivo: MotivoSinSolucion }

export interface OpcionesBloque {
  /** Whether solving may go through a quadratic in Δt (the engine leaves those for last). */
  permitirCuadratica: boolean
  /** Index of the root to use among the valid ones, ascending (defaults to the first). */
  raiz?: number
}

/**
 * Solves whatever the known values of a block allow. Returns the new values
 * in the order they were found (later ones may use earlier ones), never
 * values that were already known.
 */
export function resolverBloque(conocidos: ValoresBloque, opciones: OpcionesBloque): ResultadoBloque {
  const v: ValoresBloque = { ...conocidos }
  const despejes: Despeje[] = []
  const agregar = (d: Despeje) => {
    despejes.push(d)
    v[d.magnitud] = d.valor
  }

  // With a = 0 one velocity is enough to know the other, even with nothing else known.
  if (v.a === 0) {
    if (v.v0 !== undefined && v.vf === undefined) agregar({ magnitud: 'vf', valor: v.v0, formula: 'vf_mru' })
    else if (v.vf !== undefined && v.v0 === undefined) agregar({ magnitud: 'v0', valor: v.vf, formula: 'v0_mru' })
  }

  const incognitas = MAGNITUDES.filter((m) => v[m] === undefined)
  let resultado: ResultadoPar
  if (incognitas.length === 0 || incognitas.length > 2) {
    resultado = 'nada'
  } else if (incognitas.length === 2) {
    resultado = resolverPar(incognitas[0], incognitas[1], v as Record<Magnitud, number>, opciones)
  } else {
    resultado = resolverUna(incognitas[0], v as Record<Magnitud, number>, opciones)
  }

  if (typeof resultado === 'object' && 'motivo' in resultado) return { tipo: 'sin-solucion', motivo: resultado.motivo }
  if (resultado !== 'nada') for (const d of resultado) agregar(d)
  return despejes.length > 0 ? { tipo: 'despejes', despejes } : { tipo: 'nada' }
}

type ResultadoPar = Despeje[] | 'nada' | { motivo: MotivoSinSolucion }

/**
 * A single unknown: pretend one of the knowns is also unknown and use the
 * two-unknown case, trying first the choices that avoid a quadratic. The
 * value of the pretended one is discarded (the engine checks it later).
 */
function resolverUna(incognita: Magnitud, v: Record<Magnitud, number>, opciones: OpcionesBloque): ResultadoPar {
  let primerError: ResultadoPar | null = null
  for (const permitir of opciones.permitirCuadratica ? [false, true] : [false]) {
    for (const otra of MAGNITUDES) {
      if (otra === incognita) continue
      const { [otra]: _descartada, ...resto } = v
      const r = resolverPar(incognita, otra, resto as Record<Magnitud, number>, { ...opciones, permitirCuadratica: permitir })
      if (Array.isArray(r)) return r.filter((d) => d.magnitud === incognita)
      if (r !== 'nada') primerError ??= r
    }
  }
  return primerError ?? 'nada'
}

/** Both orders of a pair name the same case. */
function par(a: Magnitud, b: Magnitud): string {
  return [a, b].sort().join('+')
}

/** The ten closed cases: two unknowns, the other three known. */
function resolverPar(u1: Magnitud, u2: Magnitud, k: Record<Magnitud, number>, opciones: OpcionesBloque): ResultadoPar {
  const { dx, v0, vf, a, dt } = k
  switch (par(u1, u2)) {
    case par('dx', 'vf'):
      return [
        { magnitud: 'vf', valor: v0 + a * dt, formula: 'vf_v0_a_dt' },
        { magnitud: 'dx', valor: v0 * dt + 0.5 * a * dt * dt, formula: 'dx_v0_a_dt' },
      ]

    case par('dx', 'v0'):
      return [
        { magnitud: 'v0', valor: vf - a * dt, formula: 'v0_vf_a_dt' },
        { magnitud: 'dx', valor: vf * dt - 0.5 * a * dt * dt, formula: 'dx_vf_a_dt' },
      ]

    case par('a', 'dx'): {
      if (dt === 0) return v0 === vf ? 'nada' : { motivo: 'incompatible' }
      return [
        { magnitud: 'a', valor: (vf - v0) / dt, formula: 'a_v0_vf_dt' },
        { magnitud: 'dx', valor: ((v0 + vf) / 2) * dt, formula: 'dx_v0_vf_dt' },
      ]
    }

    case par('dt', 'dx'): {
      // a = 0 with equal velocities says nothing about how long the segment lasts.
      if (a === 0) return v0 === vf ? 'nada' : { motivo: 'incompatible' }
      const t = (vf - v0) / a
      if (t < 0) return { motivo: 'tiempo-negativo' }
      return [
        { magnitud: 'dt', valor: t, formula: 'dt_v0_vf_a' },
        { magnitud: 'dx', valor: (vf * vf - v0 * v0) / (2 * a), formula: 'dx_v0_vf_a' },
      ]
    }

    case par('v0', 'vf'): {
      if (dt === 0) return 'nada'
      const inicial = dx / dt - 0.5 * a * dt
      return [
        { magnitud: 'v0', valor: inicial, formula: 'v0_dx_a_dt' },
        { magnitud: 'vf', valor: inicial + a * dt, formula: 'vf_v0_a_dt' },
      ]
    }

    case par('a', 'vf'): {
      if (dt === 0) return 'nada'
      const final = (2 * dx) / dt - v0
      return [
        { magnitud: 'vf', valor: final, formula: 'vf_dx_v0_dt' },
        { magnitud: 'a', valor: (final - v0) / dt, formula: 'a_v0_vf_dt' },
      ]
    }

    case par('a', 'v0'): {
      if (dt === 0) return 'nada'
      const inicial = (2 * dx) / dt - vf
      return [
        { magnitud: 'v0', valor: inicial, formula: 'v0_dx_vf_dt' },
        { magnitud: 'a', valor: (vf - inicial) / dt, formula: 'a_v0_vf_dt' },
      ]
    }

    case par('a', 'dt'): {
      const suma = v0 + vf
      if (suma === 0) return dx === 0 ? 'nada' : { motivo: 'no-alcanza' }
      const t = (2 * dx) / suma
      if (t < 0) return { motivo: 'tiempo-negativo' }
      if (t === 0) return v0 === vf ? 'nada' : { motivo: 'incompatible' }
      return [
        { magnitud: 'dt', valor: t, formula: 'dt_dx_v0_vf' },
        { magnitud: 'a', valor: (vf - v0) / t, formula: 'a_v0_vf_dt' },
      ]
    }

    case par('dt', 'vf'): {
      if (a === 0) {
        const t = tiempoUniforme(dx, v0)
        if (typeof t !== 'number') return t
        return [
          { magnitud: 'dt', valor: t, formula: 'dt_dx_v0' },
          { magnitud: 'vf', valor: v0, formula: 'vf_mru' },
        ]
      }
      if (!opciones.permitirCuadratica) return 'nada'
      // ½·a·Δt² + v0·Δt − Δx = 0
      const raices = raicesValidas(0.5 * a, v0, -dx)
      if (raices.length === 0) return { motivo: 'no-alcanza' }
      const elegida = Math.min(opciones.raiz ?? 0, raices.length - 1)
      const t = raices[elegida]
      return [
        { magnitud: 'dt', valor: t, formula: 'dt_cuadratica_v0', raices, raizElegida: elegida },
        { magnitud: 'vf', valor: v0 + a * t, formula: 'vf_v0_a_dt' },
      ]
    }

    case par('dt', 'v0'): {
      if (a === 0) {
        const t = tiempoUniforme(dx, vf)
        if (typeof t !== 'number') return t
        return [
          { magnitud: 'dt', valor: t, formula: 'dt_dx_vf' },
          { magnitud: 'v0', valor: vf, formula: 'v0_mru' },
        ]
      }
      if (!opciones.permitirCuadratica) return 'nada'
      // Δx = vf·Δt − ½·a·Δt²  →  ½·a·Δt² − vf·Δt + Δx = 0
      const raices = raicesValidas(0.5 * a, -vf, dx)
      if (raices.length === 0) return { motivo: 'no-alcanza' }
      const elegida = Math.min(opciones.raiz ?? 0, raices.length - 1)
      const t = raices[elegida]
      return [
        { magnitud: 'dt', valor: t, formula: 'dt_cuadratica_vf', raices, raizElegida: elegida },
        { magnitud: 'v0', valor: vf - a * t, formula: 'v0_vf_a_dt' },
      ]
    }
  }
  return 'nada'
}

/** Duration to cover Δx at constant velocity v. */
function tiempoUniforme(dx: number, v: number): number | 'nada' | { motivo: MotivoSinSolucion } {
  if (v === 0) return dx === 0 ? 'nada' : { motivo: 'no-alcanza' }
  const t = dx / v
  // Moving away from the target: it's never reached going forward in time.
  return t < 0 ? { motivo: 'no-alcanza' } : t
}

/**
 * Non-negative roots of A·t² + B·t + C = 0 (A ≠ 0), ascending, without
 * repeats. A root at t = 0 is only kept when there is no positive one: "throw
 * it up until it's back at the same height" means the landing, not the throw.
 */
export function raicesValidas(A: number, B: number, C: number): number[] {
  const discriminante = B * B - 4 * A * C
  const escala = Math.max(B * B, Math.abs(4 * A * C))
  // A discriminant that is only negative by rounding is a double root.
  if (discriminante < -1e-12 * escala) return []
  const raiz = Math.sqrt(Math.max(0, discriminante))
  // Numerically stable pair (avoids cancellation when B² ≫ 4AC).
  const q = -0.5 * (B + (B >= 0 ? raiz : -raiz))
  const candidatas = q === 0 ? [0, 0] : [q / A, C / q]
  // No snapping of tiny roots to zero here: a root of 1e-8 next to one of 1e8
  // is legitimate. Rounding noise in Δx (0.3 − 0.1 − 0.2) is removed where it
  // appears instead, in the engine's sums, so C is exactly 0 when it should be.
  const noNegativas = candidatas.filter((t) => t >= 0)
  const unicas = [...new Set(noNegativas)].sort((x, y) => x - y)
  const positivas = unicas.filter((t) => t > 0)
  return positivas.length > 0 ? positivas : unicas
}

/**
 * How far a fully known block is from satisfying each of its two equations,
 * relative to the size of the terms involved (so it can be compared against a
 * fixed tolerance whatever the units).
 */
export function residuosBloque(v: Record<Magnitud, number>): { velocidad: number; desplazamiento: number } {
  const { dx, v0, vf, a, dt } = v
  const escalaV = Math.max(Math.abs(vf), Math.abs(v0), Math.abs(a * dt), 1e-12)
  const escalaX = Math.max(Math.abs(dx), Math.abs(v0 * dt), Math.abs(0.5 * a * dt * dt), 1e-12)
  return {
    velocidad: Math.abs(vf - v0 - a * dt) / escalaV,
    desplazamiento: Math.abs(dx - v0 * dt - 0.5 * a * dt * dt) / escalaX,
  }
}
