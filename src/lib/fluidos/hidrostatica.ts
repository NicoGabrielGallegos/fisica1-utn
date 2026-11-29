/**
 * Hydrostatics as Bernoulli with v = 0: across the connected liquid, p + ρ·g·y
 * is constant within each liquid. With immiscible liquids in horizontal layers
 * (densest at the bottom) under a free surface open to the atmosphere, the
 * pressure at height y is
 *
 *   p(y) = P_atm + Σ ρᵢ · g · hᵢ(y)
 *
 * where hᵢ(y) is how much of layer i lies above y.
 *
 * Trapped air: air gets stuck under every peak of the ceiling (see
 * picosDelTecho). It's sealed when the liquid outside rises past the pocket's
 * seal height (where the pocket stops being connected to the opening), at
 * atmospheric pressure. Above that, the liquid compresses it isothermally
 * (Boyle): p · A = P_atm · A₀, with areas standing in for volumes since the
 * scene is a cross-section of constant depth. The air is at the pressure of the
 * liquid at its lower surface, so p = p(y*) and the only unknown is the height
 * y* of that surface, solved by bisection.
 *
 * The state only depends on the current layers, as if the container had been
 * filled from empty. Solvers return an `EstadoFluido`, the interface the
 * scenes draw from; a future hydrodynamics solver will return the same shape
 * with velocity ≠ 0.
 */

import type { Entorno } from './entorno'
import {
  area,
  areaArriba,
  contiene,
  limitesDe,
  piezasArriba,
  recortarArriba,
  recortarDebajo,
  tramosHorizontales,
  type Punto,
} from './geometria'
import { fondoDe, interiorDe, picosDelTecho, type Recipiente } from './recipientes'

export interface EstadoFluido {
  /** Absolute pressure at `p` (Pa), or null when `p` isn't in the fluid. */
  presion: (p: Punto) => number | null
  /** Velocity at `p` (m/s). Always zero in hydrostatics. */
  velocidad: (p: Punto) => Punto
}

export interface Capa {
  id: string
  /** Density, kg/m³. */
  rho: number
  /** Thickness of the layer, measured as a band of heights (m). */
  espesor: number
}

export interface Banda {
  capa: Capa
  /** 1 for the bottom layer, counting up. */
  numero: number
  y0: number
  y1: number
  /** The band's cross-section (trapped air is drawn on top of it). */
  region: Punto[]
}

export interface Bolsa {
  /** The pocket as it was when sealed: the part of the container above the seal height. */
  region: Punto[]
  /** Height at which the pocket gets cut off from the opening. */
  sello: number
  /** Height of the air–liquid surface inside the pocket. */
  interfaz: number
  /** Absolute pressure of the trapped air, Pa. */
  presion: number
  /** Air area when sealed (A₀) and now (A), m². */
  areaInicial: number
  areaAire: number
  /** The air's cross-section, possibly in several pieces. */
  aire: Punto[][]
  /** Pieces of the air–liquid surface. */
  superficie: [number, number][]
}

export interface EscenarioHidrostatico {
  recipiente: Recipiente
  capas: Capa[]
  entorno: Entorno
}

export interface EstadoHidrostatico extends EstadoFluido {
  /** Height of the free surface. */
  nivel: number
  /** Layers from the bottom up. */
  bandas: Banda[]
  bolsas: Bolsa[]
  /** Pieces of the free surface open to the atmosphere. */
  superficie: [number, number][]
  /** Everything below the free surface (liquid, plus any trapped air). */
  debajoDelNivel: Punto[]
  /** Absolute pressure of the liquid at height y (y ≤ nivel). */
  presionLiquido: (y: number) => number
  /** Each layer's share of the column of liquid above height y. */
  columnaSobre: (y: number) => { banda: Banda; altura: number }[]
  /** The pocket whose air contains `p`, if any. */
  bolsaEn: (p: Punto) => Bolsa | null
}

/** Layers ordered as they settle: densest at the bottom (ties keep their order). */
export function ordenarCapas(capas: Capa[]): Capa[] {
  return [...capas].sort((a, b) => b.rho - a.rho)
}

const DELTA = 1e-7

/**
 * Height at which the pocket under `pico` gets connected to the opening.
 * Pieces of the container above a line only merge at vertex heights, so it's
 * enough to look just below each vertex, going down from the peak.
 *
 * A piece reaches the opening when it includes one of the rims: piezasArriba
 * keeps the original vertex tuples, so this is an exact check, which also
 * works when the merge happens right at the rims' height.
 */
function alturaDeSello(interior: Punto[], pico: Punto): number {
  const bordes = [interior[0], interior[interior.length - 1]]
  const alturas = [...new Set(interior.map(([, y]) => y))].filter((y) => y < pico[1]).sort((a, b) => b - a)
  for (const altura of alturas) {
    const pieza = piezasArriba(interior, altura - DELTA).find((p) => contiene(p, pico))
    if (pieza?.some((v) => bordes.includes(v))) return altura
  }
  return Math.min(...interior.map(([, y]) => y))
}

export function resolverHidrostatica({ recipiente, capas, entorno }: EscenarioHidrostatico): EstadoHidrostatico {
  const interior = interiorDe(recipiente)
  const fondo = fondoDe(recipiente)

  let base = fondo
  const bandas: Banda[] = ordenarCapas(capas).map((capa, i) => {
    const y0 = base
    const y1 = base + capa.espesor
    base = y1
    return { capa, numero: i + 1, y0, y1, region: recortarArriba(recortarDebajo(interior, y1), y0) }
  })
  const nivel = base

  const columnaSobre = (y: number) =>
    bandas
      .map((banda) => ({ banda, altura: Math.max(0, banda.y1 - Math.max(y, banda.y0)) }))
      .filter(({ altura }) => altura > 0)
  const presionLiquido = (y: number) =>
    entorno.pAtm + columnaSobre(y).reduce((suma, { banda, altura }) => suma + banda.capa.rho * entorno.g * altura, 0)

  const bolsas: Bolsa[] = []
  for (const pico of picosDelTecho(recipiente)) {
    if (bolsas.some((b) => contiene(b.region, pico))) continue // same body of air as an earlier peak
    const sello = alturaDeSello(interior, pico)
    if (nivel <= sello) continue // the liquid hasn't sealed it yet
    const region = piezasArriba(interior, sello + DELTA).find((p) => contiene(p, pico))
    if (!region) continue

    const areaInicial = area(region)
    const tope = Math.min(nivel, limitesDe(region).yMax)
    // Boyle: p(y)·A(y) = P_atm·A₀. The left side decreases with y, so bisect.
    let abajo = sello
    let arriba = tope
    for (let i = 0; i < 60; i++) {
      const medio = (abajo + arriba) / 2
      if (presionLiquido(medio) * areaArriba(region, medio) > entorno.pAtm * areaInicial) abajo = medio
      else arriba = medio
    }
    const interfaz = (abajo + arriba) / 2
    const aire = piezasArriba(region, interfaz)
    bolsas.push({
      region,
      sello,
      interfaz,
      presion: presionLiquido(interfaz),
      areaInicial,
      areaAire: aire.reduce((suma, p) => suma + area(p), 0),
      aire,
      superficie: tramosHorizontales(region, interfaz + 1e-9),
    })
  }

  const enAlgunaBolsa = (p: Punto) => bolsas.some((b) => contiene(b.region, p))
  const bolsaEn = (p: Punto) => bolsas.find((b) => b.aire.some((pieza) => contiene(pieza, p))) ?? null
  const debajoDelNivel = recortarDebajo(interior, nivel)
  const superficie = tramosHorizontales(interior, nivel - 1e-9).filter(
    ([x0, x1]) => !enAlgunaBolsa([(x0 + x1) / 2, nivel - 1e-6]),
  )

  return {
    nivel,
    bandas,
    bolsas,
    superficie,
    debajoDelNivel,
    presionLiquido,
    columnaSobre,
    bolsaEn,
    presion: (p) => {
      const bolsa = bolsaEn(p)
      if (bolsa) return bolsa.presion
      return contiene(debajoDelNivel, p) ? presionLiquido(p[1]) : null
    },
    velocidad: () => [0, 0],
  }
}
