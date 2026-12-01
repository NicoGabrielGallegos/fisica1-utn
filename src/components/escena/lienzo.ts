/**
 * Measures shared by every SVG canvas of the site (simulation scenes and
 * function charts) and drawn by Reglas.tsx, so both read as the same visual
 * system: same grid, same translucent ruler bands along the bottom and left
 * edges, same tick marks and label size.
 *
 * Everything here works in SVG units of a viewBox that is always `ANCHO_LIENZO`
 * wide, so sizes are effectively pixels and scale with the canvas.
 */

export const ANCHO_LIENZO = 640
/** Thickness of the bottom ruler, in SVG units. */
export const BANDA_INFERIOR = 22
/** Minimum thickness of the left ruler, in SVG units (it grows to fit long labels). */
export const BANDA_IZQUIERDA = 36
export const TAMANO_ETIQUETA = 10

/** Hint line under a canvas ("drag to pan · wheel to zoom"). */
export const CLASE_AYUDA = 'mt-2 text-xs text-neutral-500 dark:text-neutral-400'

/** One axis of a canvas: what part of it is visible and how to place and label it. */
export interface EjeRegla {
  /** Visible range, in world units. */
  min: number
  max: number
  /** Grid / major tick step, a 1-2-5 number. */
  paso: number
  /** World coordinate → SVG coordinate along this axis. */
  a: (v: number) => number
  /** Label of a major tick. */
  texto: (v: number) => string
}

/** Default tick label: the number with float noise trimmed. */
export function textoDeMarca(v: number, factor = 1): string {
  return Number((v / factor).toPrecision(6)).toString()
}

/** Width the left ruler needs for the given tick labels. */
export function anchoBandaIzquierda(etiquetas: string[]): number {
  const caracteres = Math.max(0, ...etiquetas.map((e) => e.length))
  return Math.max(BANDA_IZQUIERDA, Math.ceil(15 + 6 * caracteres))
}
