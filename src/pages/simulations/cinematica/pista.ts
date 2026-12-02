import { ANCHO_LIENZO } from '../../../components/escena/lienzo'

/** Distance from the track (y = 0) to the first lane, and between lanes, SVG units. */
export const ALTURA_PRIMER_CARRIL = 30
export const SEPARACION_CARRILES = 52
/** Room a lane needs above its center (acceleration arrow), SVG units. */
const ALTO_CARRIL = 34
/** Room below the track: the camera keeps 11 % of the width under the content (see camara.ts). */
const ESPACIO_INFERIOR = 0.11 * ANCHO_LIENZO

/** Height / width a 1D scene needs so `n` lanes fit above the track, with some air. */
export function proporcionParaCarriles(n: number): number {
  const alto = ESPACIO_INFERIOR + ALTURA_PRIMER_CARRIL + (Math.max(1, n) - 1) * SEPARACION_CARRILES + ALTO_CARRIL + 16
  return Math.max(0.3, alto / ANCHO_LIENZO)
}
