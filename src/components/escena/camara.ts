import { niceNumber } from '../../lib/niceScale'
import type { Marco } from './contexto'

/**
 * What part of the world the scene shows: horizontal center, bottom edge and
 * width, all in metres. The height follows from the scene's aspect ratio.
 */
export interface Vista {
  cx: number
  yMin: number
  ancho: number
}

/**
 * Room kept free below the content (labels and the ruler) and above it, as a
 * share of the view *width*: the viewBox is always 640 units wide, so these are
 * fixed sizes on screen no matter how tall the scene gets.
 */
const MARGEN_INFERIOR = 0.11
const MARGEN_SUPERIOR = 0.04
/**
 * Hysteresis band for auto-framing: while the content fills between these
 * shares of the view the zoom stays put, so growing a body is visible as
 * growth. Past either edge the camera follows to keep it exactly at the edge.
 */
const OCUPACION_MAXIMA = 0.85
const OCUPACION_MINIMA = 0.3
const OCUPACION_INICIAL = 0.55

export const ANCHO_MINIMO = 0.005
export const ANCHO_MAXIMO = 50

export function marcoDe(vista: Vista, proporcion: number): Marco {
  return {
    xMin: vista.cx - vista.ancho / 2,
    xMax: vista.cx + vista.ancho / 2,
    yMin: vista.yMin,
    yMax: vista.yMin + vista.ancho * proporcion,
  }
}

/** Where framed content sits vertically: on the bottom (like an object on the ground) or centered. */
export type Anclaje = 'abajo' | 'centro'

/**
 * The view that should show `contenido`, starting from the current one
 * (`actual`), or framed from scratch when there is none.
 */
export function encuadrar(actual: Vista | null, contenido: Marco, proporcion: number, anclaje: Anclaje = 'abajo'): Vista {
  const anchoContenido = contenido.xMax - contenido.xMin
  const altoContenido = contenido.yMax - contenido.yMin
  const altoUtil = proporcion - MARGEN_INFERIOR - MARGEN_SUPERIOR
  /** Share of the view the content takes up at a given view width. */
  const ocupacion = (ancho: number) => Math.max(anchoContenido / ancho, altoContenido / (ancho * altoUtil))

  let ancho = actual?.ancho ?? ocupacion(1) / OCUPACION_INICIAL
  const ocupada = ocupacion(ancho)
  if (ocupada > OCUPACION_MAXIMA) ancho *= ocupada / OCUPACION_MAXIMA
  else if (ocupada < OCUPACION_MINIMA) ancho *= ocupada / OCUPACION_MINIMA

  return {
    cx: (contenido.xMin + contenido.xMax) / 2,
    // Centered content still keeps at least the bottom margin free.
    yMin:
      anclaje === 'centro'
        ? Math.min(contenido.yMin - MARGEN_INFERIOR * ancho, (contenido.yMin + contenido.yMax) / 2 - (ancho * proporcion) / 2)
        : contenido.yMin - MARGEN_INFERIOR * ancho,
    ancho,
  }
}

/** One smoothing step from `desde` towards `hacia` (zoom interpolated in log space). */
export function acercar(desde: Vista, hacia: Vista, k: number): Vista {
  return {
    cx: desde.cx + (hacia.cx - desde.cx) * k,
    yMin: desde.yMin + (hacia.yMin - desde.yMin) * k,
    ancho: desde.ancho * (hacia.ancho / desde.ancho) ** k,
  }
}

export function casiIguales(a: Vista, b: Vista): boolean {
  const tolerancia = 1e-3 * b.ancho
  return (
    Math.abs(a.cx - b.cx) < tolerancia &&
    Math.abs(a.yMin - b.yMin) < tolerancia &&
    Math.abs(a.ancho / b.ancho - 1) < 1e-3
  )
}

/** Grid / ruler step for a view width: a 1-2-5 number giving roughly 10 divisions. */
export function pasoDeGrilla(ancho: number): number {
  return niceNumber(ancho / 10, true)
}

/** Unit to label a ruler with, given its step. */
export function unidadDeRegla(paso: number): { simbolo: string; factor: number } {
  if (paso >= 500) return { simbolo: 'km', factor: 1000 }
  if (paso >= 0.5) return { simbolo: 'm', factor: 1 }
  if (paso >= 0.01) return { simbolo: 'cm', factor: 0.01 }
  return { simbolo: 'mm', factor: 0.001 }
}

/** Multiples of `paso` inside [min, max], computed by index so they don't drift. */
export function marcas(min: number, max: number, paso: number): number[] {
  const resultado: number[] = []
  for (let i = Math.ceil(min / paso); i <= Math.floor(max / paso); i++) resultado.push(i * paso)
  return resultado
}
