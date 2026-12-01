import type { Eje, Resolucion } from './motor'

/** A segment with every value known, ready to evaluate. */
export interface TramoCompleto {
  t0: number
  tf: number
  ejes: Partial<Record<Eje, { x0: number; v0: number; a: number }>>
}

/**
 * The motion of a fully solved body as functions of absolute time. Outside
 * [t0, tf] the values are those of the nearest end (the body is simply not
 * simulated there), so an animation can clamp without special cases.
 */
export interface Movimiento {
  ejes: readonly Eje[]
  t0: number
  tf: number
  /** Start instant of every segment after the first: where the acceleration changes. */
  cambios: number[]
  tramoEn: (t: number) => number
  posicion: (eje: Eje, t: number) => number
  velocidad: (eje: Eje, t: number) => number
  aceleracion: (eje: Eje, t: number) => number
}

/** Builds the motion of a solved body, or null if anything is still missing or contradictory. */
export function movimientoDe(resolucion: Resolucion, ejes: readonly Eje[]): Movimiento | null {
  if (!resolucion.completo || resolucion.tramos.length === 0) return null
  const tramos: TramoCompleto[] = resolucion.tramos.map((t) => {
    const porEje: TramoCompleto['ejes'] = {}
    for (const eje of ejes) {
      const e = t.ejes[eje]!
      porEje[eje] = { x0: e.x0!, v0: e.v0!, a: e.a! }
    }
    return { t0: t.t0!, tf: t.tf!, ejes: porEje }
  })
  return crearMovimiento(tramos, ejes)
}

export function crearMovimiento(tramos: TramoCompleto[], ejes: readonly Eje[]): Movimiento {
  const t0 = tramos[0].t0
  const tf = tramos[tramos.length - 1].tf

  /** The segment that contains t: the last one starting at or before it, skipping zero-length ones. */
  function tramoEn(t: number): number {
    let indice = 0
    for (let i = 0; i < tramos.length; i++) {
      if (tramos[i].tf > tramos[i].t0 && t >= tramos[i].t0) indice = i
    }
    return indice
  }

  function evaluar(eje: Eje, t: number) {
    const tc = Math.min(tf, Math.max(t0, t))
    const tramo = tramos[tramoEn(tc)]
    const e = tramo.ejes[eje]!
    const s = tc - tramo.t0
    return { e, s }
  }

  return {
    ejes,
    t0,
    tf,
    cambios: tramos.slice(1).map((t) => t.t0),
    tramoEn,
    posicion: (eje, t) => {
      const { e, s } = evaluar(eje, t)
      return e.x0 + e.v0 * s + 0.5 * e.a * s * s
    },
    velocidad: (eje, t) => {
      const { e, s } = evaluar(eje, t)
      return e.v0 + e.a * s
    },
    aceleracion: (eje, t) => evaluar(eje, t).e.a,
  }
}
