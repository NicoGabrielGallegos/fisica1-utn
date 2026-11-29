/**
 * Communicating vessels as a network of tubes on a shared base. The base and
 * the bottom of every tube hold the main liquid (density ρ_b); on top of it,
 * each tube may hold its own lighter liquids poured into it (immiscible,
 * floating, the lightest on top).
 *
 * Equilibrium: the main liquid is continuous through the base, so at any
 * height inside it the pressure is the same in every tube. Its surface in
 * tube k therefore sits at
 *
 *   yₖ = Y − Σₑ (ρₑ / ρ_b) · eₑ
 *
 * where the sum runs over the liquids poured into tube k (thickness eₑ) and Y
 * is a common "equivalent level": where the main liquid would stand with
 * nothing poured on it. The amount of main liquid is fixed (here, as the area
 * of the cross-section it fills), and Y is found by bisection so the liquid
 * spread over the base and the tubes adds up to it. That's why pouring oil
 * into one tube makes the water rise in the others.
 *
 * Same Bernoulli-with-v = 0 idea as hidrostatica.ts; Pascal's pistons will
 * add another boundary condition on top of tubes to this same network.
 */

import type { Entorno } from './entorno'
import { contiene, type Punto } from './geometria'
import { areaDeTubo, type SistemaGeometrico, type TuboGeometrico } from './tubos'

export interface CapaTubo {
  id: string
  /** kg/m³, lower than the main liquid's. */
  rho: number
  /** m */
  espesor: number
}

export interface EscenarioVasos {
  sistema: SistemaGeometrico
  /** Main liquid's density, kg/m³. */
  rhoBase: number
  /** Amount of main liquid, as the cross-section area it fills (m²). */
  areaBase: number
  /** Liquids poured into each tube (by tube id), in any order. */
  capas: Record<string, CapaTubo[]>
  entorno: Entorno
}

export interface TramoDeColumna {
  /** null for the main liquid. */
  capa: CapaTubo | null
  rho: number
  y0: number
  y1: number
}

export interface Columna {
  tubo: TuboGeometrico
  /** Surface of the main liquid in this tube. */
  nivelBase: number
  /** What's in the tube from the base up: main liquid, then each poured liquid. */
  tramos: TramoDeColumna[]
  /** Top of the liquid in this tube (its free surface). */
  tope: number
}

export interface EstadoVasos {
  /** Equivalent level of the main liquid. */
  nivelEquivalente: number
  columnas: Columna[]
  /** Amount of main liquid actually used, after keeping it within limits (m²). */
  areaBase: number
  /** Least and most main liquid that keep every tube from emptying into the base or spilling (m²). */
  areaMinima: number
  areaMaxima: number
  /** Absolute pressure at `p`, or null if it's not in the liquid. */
  presion: (p: Punto) => number | null
  /** The tube whose inside contains `p` above the base, if any. */
  tuboEn: (p: Punto) => TuboGeometrico | null
}

/** Poured liquids as they settle in a tube: densest at the bottom. */
export function ordenarCapasTubo(capas: CapaTubo[]): CapaTubo[] {
  return [...capas].sort((a, b) => b.rho - a.rho)
}

/** How far each tube's main liquid sits below the equivalent level: Σ (ρₑ/ρ_b)·eₑ. */
function desnivel(capas: CapaTubo[], rhoBase: number): number {
  return capas.reduce((s, c) => s + (c.rho / rhoBase) * c.espesor, 0)
}

export function resolverVasos({ sistema, rhoBase, areaBase, capas, entorno }: EscenarioVasos): EstadoVasos {
  const { base } = sistema
  const areaDeLaBase = (base.xMax - base.xMin) * base.alto
  const datos = sistema.tubos.map((tubo) => {
    const propias = ordenarCapasTubo(capas[tubo.tubo.id] ?? [])
    return { tubo, propias, delta: desnivel(propias, rhoBase), espesor: propias.reduce((s, c) => s + c.espesor, 0) }
  })

  const areaConNivel = (Y: number) =>
    areaDeLaBase + datos.reduce((s, d) => s + areaDeTubo(d.tubo, base.techo, Math.max(base.techo, Y - d.delta)), 0)

  // The main liquid can't go below the base in any tube (the poured liquid
  // would leak into the base) nor push any column over its tube's top.
  const nivelMinimo = base.techo + Math.max(0, ...datos.map((d) => d.delta))
  const nivelMaximo = Math.min(...datos.map((d) => d.tubo.tope - d.espesor + d.delta))
  const areaMinima = areaConNivel(nivelMinimo)
  const areaMaxima = areaConNivel(Math.max(nivelMinimo, nivelMaximo))
  const areaUsada = Math.min(Math.max(areaBase, areaMinima), areaMaxima)

  let abajo = nivelMinimo
  let arriba = Math.max(nivelMinimo, nivelMaximo)
  for (let i = 0; i < 60; i++) {
    const medio = (abajo + arriba) / 2
    if (areaConNivel(medio) < areaUsada) abajo = medio
    else arriba = medio
  }
  const Y = (abajo + arriba) / 2

  const columnas: Columna[] = datos.map(({ tubo, propias, delta }) => {
    const nivelBase = Y - delta
    const tramos: TramoDeColumna[] = [{ capa: null, rho: rhoBase, y0: base.techo, y1: nivelBase }]
    let y = nivelBase
    // Poured liquids float lightest-on-top: stack them from the densest up.
    for (const capa of propias) {
      tramos.push({ capa, rho: capa.rho, y0: y, y1: y + capa.espesor })
      y += capa.espesor
    }
    return { tubo, nivelBase, tramos, tope: y }
  })

  const tuboEn = (p: Punto) =>
    p[1] > base.techo ? (sistema.tubos.find((t) => contiene(t.poligono, p)) ?? null) : null
  const enLaBase = (p: Punto) => p[0] >= base.xMin && p[0] <= base.xMax && p[1] >= base.yMin && p[1] <= base.techo

  const presion = (p: Punto): number | null => {
    if (enLaBase(p)) return entorno.pAtm + rhoBase * entorno.g * (Y - p[1])
    const tubo = tuboEn(p)
    const columna = tubo && columnas.find((c) => c.tubo === tubo)
    if (!columna || p[1] > columna.tope) return null
    // Add up every stretch of liquid above the point, in this tube.
    return columna.tramos.reduce(
      (suma, t) => suma + t.rho * entorno.g * Math.max(0, t.y1 - Math.max(p[1], t.y0)),
      entorno.pAtm,
    )
  }

  return {
    nivelEquivalente: Y,
    columnas,
    areaBase: areaUsada,
    areaMinima,
    areaMaxima,
    presion,
    tuboEn,
  }
}

/**
 * Amount of main liquid that puts its surface in tube `indice` at height y
 * (for dragging that surface). Moving it in one tube moves it in all of them.
 */
export function areaParaNivel(escenario: EscenarioVasos, indice: number, y: number): number {
  const { sistema, rhoBase, capas } = escenario
  const { base } = sistema
  const deltas = sistema.tubos.map((t) => desnivel(capas[t.tubo.id] ?? [], rhoBase))
  const Y = y + deltas[indice]
  return (
    (base.xMax - base.xMin) * base.alto +
    sistema.tubos.reduce((s, t, k) => s + areaDeTubo(t, base.techo, Math.max(base.techo, Y - deltas[k])), 0)
  )
}
