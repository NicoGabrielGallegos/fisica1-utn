/**
 * Geometry of a set of communicating vessels: a horizontal channel along the
 * bottom (the base) with vertical tubes of different shapes standing on it,
 * all open at the top. Cross-section in metres, y up.
 *
 * The base is a rectangle that can be placed and sized freely; each tube
 * stands on it at a horizontal position measured from the base's left end
 * (the center of the tube's bottom), without overlapping its neighbors.
 */

import { area, esSimple, recortarArriba, recortarDebajo, type Punto } from './geometria'

export type FormaTubo = 'recto' | 'conico' | 'bulbos' | 'zigzag'

export const FORMAS_TUBO: { id: FormaTubo; nombre: string }[] = [
  { id: 'recto', nombre: 'Recto' },
  { id: 'conico', nombre: 'Cónico' },
  { id: 'bulbos', nombre: 'Con bulbos' },
  { id: 'zigzag', nombre: 'Zigzag' },
]

export interface Tubo {
  id: string
  forma: FormaTubo
  /** Inner width of the tube's narrow part (m). */
  ancho: number
  /** Height of the tube above the base (m). */
  alto: number
  /** Center of the tube's bottom, measured from the base's left end (m). */
  x: number
}

export interface Base {
  /** Bottom-left corner of the base's inside (m). */
  x: number
  y: number
  /** Inner width and height of the channel (m). */
  ancho: number
  alto: number
}

export interface TuboGeometrico {
  tubo: Tubo
  /** Left and right walls, from the base up to the top. */
  izquierda: Punto[]
  derecha: Punto[]
  /** Closed outline of the tube's inside (open to the base below and the air above). */
  poligono: Punto[]
  /** Height of the top opening. */
  tope: number
}

export interface SistemaGeometrico {
  tubos: TuboGeometrico[]
  /** The base channel's inside; `techo` is the height the tubes stand on. */
  base: { xMin: number; xMax: number; yMin: number; techo: number; alto: number }
  /** Outline of the whole set; the walls are every edge except the openings. */
  contorno: Punto[]
  /** Edges of `contorno` (from point i to i + 1) that are tube openings. */
  aberturas: number[]
}

/** Smallest gap allowed between neighboring tubes at their widest (m). */
export const SEPARACION_MINIMA = 0.01

const RADIO_BULBO = 1.6 // × width
const ENSANCHE_CONICO = 2.5 // top width / bottom width
const AMPLITUD_ZIGZAG = 1.6 // × width

/**
 * Radius of the bulbs: `RADIO_BULBO` × width, but small enough that both bulbs fit
 * in the tube without touching each other or the top.
 */
function radioBulbo({ ancho, alto }: Tubo): number {
  return Math.max(ancho * 0.55, Math.min(ancho * RADIO_BULBO, 0.17 * alto))
}

/** Half of the widest horizontal extent of a tube's shape, to lay tubes out side by side. */
export function semiAnchoMaximo(tubo: Tubo): number {
  const { forma, ancho } = tubo
  switch (forma) {
    case 'recto':
      return ancho / 2
    case 'conico':
      return (ancho * ENSANCHE_CONICO) / 2
    case 'bulbos':
      return radioBulbo(tubo)
    case 'zigzag':
      return ancho * AMPLITUD_ZIGZAG + ancho
  }
}

/** Both walls of a tube centered at cx, standing on y0. */
function paredesDe(tubo: Tubo, cx: number, y0: number): { izquierda: Punto[]; derecha: Punto[] } {
  const { forma, ancho, alto } = tubo
  const tope = y0 + alto
  const w = ancho / 2

  if (forma === 'recto') {
    return {
      izquierda: [[cx - w, y0], [cx - w, tope]],
      derecha: [[cx + w, y0], [cx + w, tope]],
    }
  }

  if (forma === 'conico') {
    const arriba = w * ENSANCHE_CONICO
    return {
      izquierda: [[cx - w, y0], [cx - arriba, tope]],
      derecha: [[cx + w, y0], [cx + arriba, tope]],
    }
  }

  if (forma === 'bulbos') {
    // Two round bulbs along a straight tube: the half-width is the larger of
    // the tube's and each circle's at that height.
    const r = radioBulbo(tubo)
    const centros = [y0 + 0.32 * alto, y0 + 0.68 * alto]
    const alturas = new Set<number>([y0, tope])
    for (const c of centros) {
      const mitad = Math.sqrt(r * r - w * w)
      for (let i = 0; i <= 40; i++) alturas.add(c - mitad + (2 * mitad * i) / 40)
    }
    const semiAncho = (y: number) =>
      Math.max(w, ...centros.map((c) => Math.sqrt(Math.max(0, r * r - (y - c) ** 2))))
    const ys = [...alturas].filter((y) => y >= y0 && y <= tope).sort((a, b) => a - b)
    return {
      izquierda: ys.map((y) => [cx - semiAncho(y), y] as const),
      derecha: ys.map((y) => [cx + semiAncho(y), y] as const),
    }
  }

  // Zigzag: the center line goes left and right while always rising, so no
  // stretch slopes down (that would trap air). Walls are offset horizontally
  // by the half-width over the cosine of the slope, so the tube keeps its
  // width across.
  const a = ancho * AMPLITUD_ZIGZAG
  const tramo = alto / 6
  const centro: Punto[] = [
    [cx, y0],
    [cx, y0 + tramo * 0.6],
    [cx + a, y0 + tramo * 1.6],
    [cx - a, y0 + tramo * 3],
    [cx + a, y0 + tramo * 4.4],
    [cx, y0 + tramo * 5.4],
    [cx, tope],
  ]
  const semiAnchoTramo = (p: Punto, q: Punto) => w * (Math.hypot(q[0] - p[0], q[1] - p[1]) / (q[1] - p[1]))
  const semiAnchoEn = (i: number) => {
    const antes = i > 0 ? semiAnchoTramo(centro[i - 1], centro[i]) : null
    const despues = i < centro.length - 1 ? semiAnchoTramo(centro[i], centro[i + 1]) : null
    return antes && despues ? (antes + despues) / 2 : (antes ?? despues ?? w)
  }
  return {
    izquierda: centro.map(([x, y], i) => [x - semiAnchoEn(i), y] as const),
    derecha: centro.map(([x, y], i) => [x + semiAnchoEn(i), y] as const),
  }
}

/** Tubes sorted left to right. */
export function ordenarTubos(tubos: Tubo[]): Tubo[] {
  return [...tubos].sort((a, b) => a.x - b.x)
}

/**
 * Whether the set is physically drawable: every tube's bottom inside the base,
 * no two tubes touching at their widest, sizes positive, and an outline that
 * doesn't cross itself.
 */
export function esSistemaValido(base: Base, tubos: Tubo[]): boolean {
  if (base.ancho <= 0 || base.alto <= 0) return false
  const ordenados = ordenarTubos(tubos)
  for (let i = 0; i < ordenados.length; i++) {
    const t = ordenados[i]
    if (t.ancho <= 0 || t.alto <= 0) return false
    if (t.x - t.ancho / 2 < -1e-9 || t.x + t.ancho / 2 > base.ancho + 1e-9) return false
    const siguiente = ordenados[i + 1]
    if (siguiente && siguiente.x - t.x < semiAnchoMaximo(t) + semiAnchoMaximo(siguiente) + SEPARACION_MINIMA - 1e-9)
      return false
  }
  return esSimple(construirSistema(base, tubos).contorno)
}

/** Builds the tubes' walls and the whole outline. */
export function construirSistema(base: Base, tubos: Tubo[]): SistemaGeometrico {
  const techo = base.y + base.alto
  const geometricos: TuboGeometrico[] = ordenarTubos(tubos).map((tubo) => {
    const { izquierda, derecha } = paredesDe(tubo, base.x + tubo.x, techo)
    return { tubo, izquierda, derecha, poligono: [...izquierda, ...[...derecha].reverse()], tope: techo + tubo.alto }
  })

  const xMin = base.x
  const xMax = base.x + base.ancho
  // Bottom of the base, up its right end, then up and down every tube from
  // right to left along the base's ceiling, and back to the left end. A tube
  // flush with an end would repeat a point, so repeats are skipped.
  const contorno: Punto[] = []
  const agregar = (p: Punto) => {
    const ultimo = contorno[contorno.length - 1]
    if (!ultimo || Math.abs(ultimo[0] - p[0]) > 1e-12 || Math.abs(ultimo[1] - p[1]) > 1e-12) contorno.push(p)
  }
  agregar([xMin, base.y])
  agregar([xMax, base.y])
  agregar([xMax, techo])
  const aberturas: number[] = []
  for (let i = geometricos.length - 1; i >= 0; i--) {
    const { izquierda, derecha } = geometricos[i]
    derecha.forEach(agregar)
    aberturas.push(contorno.length - 1)
    ;[...izquierda].reverse().forEach(agregar)
  }
  agregar([xMin, techo])
  const [primero] = contorno
  const ultimo = contorno[contorno.length - 1]
  if (Math.abs(primero[0] - ultimo[0]) < 1e-12 && Math.abs(primero[1] - ultimo[1]) < 1e-12) contorno.pop()

  return {
    tubos: geometricos,
    base: { xMin, xMax, yMin: base.y, techo, alto: base.alto },
    contorno,
    aberturas,
  }
}

/**
 * Moves from one arrangement towards another as far as it stays valid
 * (every number is interpolated together), so dragging into an overlap or past
 * the base's end stops at contact instead of freezing.
 */
export function acercarSistema(
  actual: { base: Base; tubos: Tubo[] },
  objetivo: { base: Base; tubos: Tubo[] },
): { base: Base; tubos: Tubo[] } {
  if (esSistemaValido(objetivo.base, objetivo.tubos)) return objetivo
  const mezclar = (t: number) => ({
    base: {
      x: actual.base.x + t * (objetivo.base.x - actual.base.x),
      y: actual.base.y + t * (objetivo.base.y - actual.base.y),
      ancho: actual.base.ancho + t * (objetivo.base.ancho - actual.base.ancho),
      alto: actual.base.alto + t * (objetivo.base.alto - actual.base.alto),
    },
    tubos: objetivo.tubos.map((o) => {
      const a = actual.tubos.find((t) => t.id === o.id) ?? o
      return { ...o, x: a.x + t * (o.x - a.x), ancho: a.ancho + t * (o.ancho - a.ancho), alto: a.alto + t * (o.alto - a.alto) }
    }),
  })
  let valido = 0
  let invalido = 1
  for (let i = 0; i < 40; i++) {
    const medio = (valido + invalido) / 2
    const m = mezclar(medio)
    if (esSistemaValido(m.base, m.tubos)) valido = medio
    else invalido = medio
  }
  return mezclar(valido)
}

/** Area of a tube between heights y0 and y1 (m²). */
export function areaDeTubo(tubo: TuboGeometrico, y0: number, y1: number): number {
  if (y1 <= y0) return 0
  return area(recortarArriba(recortarDebajo(tubo.poligono, y1), y0))
}

/** A tube's inside between heights y0 and y1, for drawing. */
export function regionDeTubo(tubo: TuboGeometrico, y0: number, y1: number): Punto[] {
  if (y1 <= y0) return []
  return recortarArriba(recortarDebajo(tubo.poligono, y1), y0)
}
