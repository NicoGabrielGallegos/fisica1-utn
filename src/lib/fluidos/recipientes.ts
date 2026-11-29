/**
 * Containers seen as a 2D cross-section. The wall is an open polyline that
 * starts at the left rim, goes down and around, and ends at the right rim;
 * the segment between both rims is the opening to the atmosphere. Closing the
 * polyline gives the interior polygon. SI units (metres).
 */

import { areaConSigno, esSimple, type Punto } from './geometria'

export interface Recipiente {
  paredes: Punto[]
}

export interface FormaRecipiente {
  id: string
  nombre: string
  paredes: Punto[]
}

export const FORMAS_RECIPIENTE: FormaRecipiente[] = [
  {
    id: 'rectangular',
    nombre: 'Rectangular',
    paredes: [
      [-0.3, 0.6],
      [-0.3, 0],
      [0.3, 0],
      [0.3, 0.6],
    ],
  },
  {
    id: 'trapecio',
    nombre: 'Trapecio (más ancho arriba)',
    paredes: [
      [-0.4, 0.6],
      [-0.2, 0],
      [0.2, 0],
      [0.4, 0.6],
    ],
  },
  {
    id: 'embudo',
    nombre: 'Embudo',
    paredes: [
      [-0.4, 0.6],
      [-0.06, 0.2],
      [-0.06, 0],
      [0.06, 0],
      [0.06, 0.2],
      [0.4, 0.6],
    ],
  },
  {
    id: 'botella',
    nombre: 'Botella',
    paredes: [
      [-0.06, 0.7],
      [-0.06, 0.5],
      [-0.3, 0.38],
      [-0.3, 0],
      [0.3, 0],
      [0.3, 0.38],
      [0.06, 0.5],
      [0.06, 0.7],
    ],
  },
  {
    // A chamber under a ceiling next to an open column: the pressure under the
    // ceiling still depends only on the depth below the free surface.
    id: 'en-l',
    nombre: 'En L (con techo)',
    paredes: [
      [-0.4, 0.7],
      [-0.4, 0],
      [0.4, 0],
      [0.4, 0.3],
      [-0.2, 0.3],
      [-0.2, 0.7],
    ],
  },
  {
    // The ceiling rises away from the column, so once the liquid passes the
    // column's base the air under the high corner can't get out.
    id: 'bolson',
    nombre: 'Techo inclinado (atrapa aire)',
    paredes: [
      [-0.4, 0.7],
      [-0.4, 0],
      [0.4, 0],
      [0.4, 0.45],
      [-0.2, 0.3],
      [-0.2, 0.7],
    ],
  },
]

/** The closed interior polygon. */
export function interiorDe(recipiente: Recipiente): Punto[] {
  return recipiente.paredes
}

/** Highest level the liquid can reach without spilling: the lower rim. */
export function nivelMaximo(recipiente: Recipiente): number {
  const { paredes } = recipiente
  return Math.min(paredes[0][1], paredes[paredes.length - 1][1])
}

/** Lowest point of the container. */
export function fondoDe(recipiente: Recipiente): number {
  return Math.min(...recipiente.paredes.map(([, y]) => y))
}

/**
 * Where air gets trapped. Air rises and gets stuck at any local maximum of the
 * ceiling other than the opening: a vertex (or a flat run of vertices) whose
 * two neighbors are both lower and where the outline turns convex, i.e. the
 * interior lies below it. A convex turn has the same sign as the polygon's
 * orientation; a floor bump (interior above) turns the other way.
 *
 * Returns, for each peak, a point just inside the container below it.
 */
export function picosDelTecho(recipiente: Recipiente): Punto[] {
  const { paredes } = recipiente
  const ultimo = paredes.length - 1
  const orientacion = Math.sign(areaConSigno(paredes))
  const misma = (a: number, b: number) => Math.abs(a - b) < 1e-9
  const picos: Punto[] = []

  // Rims (first and last points) are the opening, so they're skipped.
  for (let i = 1; i < ultimo; ) {
    let j = i
    while (j + 1 < ultimo && misma(paredes[j + 1][1], paredes[i][1])) j++
    const anterior = paredes[i - 1]
    const siguiente = paredes[j + 1]
    const [x, y] = paredes[i]
    if (anterior[1] < y && siguiente[1] < y) {
      const entrada = [x - anterior[0], y - anterior[1]]
      const salida = [siguiente[0] - paredes[j][0], siguiente[1] - paredes[j][1]]
      const giro = Math.sign(entrada[0] * salida[1] - entrada[1] * salida[0])
      if (giro === orientacion) {
        if (i === j) {
          // Step a hair along the bisector of both edges, which points into the wedge below the peak.
          const a = Math.hypot(anterior[0] - x, anterior[1] - y)
          const b = Math.hypot(siguiente[0] - x, siguiente[1] - y)
          const bx = (anterior[0] - x) / a + (siguiente[0] - x) / b
          const by = (anterior[1] - y) / a + (siguiente[1] - y) / b
          const largo = Math.hypot(bx, by) || 1
          picos.push([x + (1e-5 * bx) / largo, y + (1e-5 * by) / largo])
        } else {
          picos.push([(x + paredes[j][0]) / 2, y - 1e-5])
        }
      }
    }
    i = j + 1
  }
  return picos
}

/**
 * Whether a hand-edited wall is acceptable: at least three points and an
 * outline (opening included) that doesn't cross itself. Walls may rise above
 * the rims, and ceilings may trap air: that air is simulated (see
 * hidrostatica.ts). The liquid can't rise above the lower rim, where it spills.
 */
export function esRecipienteValido(recipiente: Recipiente): boolean {
  return recipiente.paredes.length >= 3 && esSimple(recipiente.paredes)
}

/** How far (m) a dragged vertex stays from whatever blocks it. */
const MARGEN_CONTACTO = 0.001

/**
 * Moves vertex `indice` towards `objetivo` as far as it stays valid, so a drag
 * into a forbidden spot stops at the edge instead of freezing.
 *
 * Besides the straight path, it tries moving only horizontally and only
 * vertically, and keeps whichever lands closest to the target: that makes the
 * vertex slide along whatever blocks it. Each path is bisected from the
 * current (valid) position up to where it stops being valid, so the vertex
 * can't jump through a wall to a valid spot on the other side.
 */
export function moverVerticeHacia(recipiente: Recipiente, indice: number, objetivo: Punto): Recipiente {
  const actual = recipiente.paredes[indice]
  const con = (p: Punto): Recipiente => ({ paredes: recipiente.paredes.map((v, i) => (i === indice ? p : v)) })
  const directo = con(objetivo)
  if (esRecipienteValido(directo)) return directo

  const hastaDondeSePuede = (destino: Punto): Punto => {
    const en = (t: number): Punto => [actual[0] + t * (destino[0] - actual[0]), actual[1] + t * (destino[1] - actual[1])]
    let valido = 0
    let invalido = 1
    if (esRecipienteValido(con(destino))) return destino
    for (let i = 0; i < 30; i++) {
      const medio = (valido + invalido) / 2
      if (esRecipienteValido(con(en(medio)))) valido = medio
      else invalido = medio
    }
    // Stop a little before touching, instead of leaving a hairline gap.
    const largo = Math.hypot(destino[0] - actual[0], destino[1] - actual[1])
    return en(Math.max(0, valido - (largo > 0 ? MARGEN_CONTACTO / largo : 0)))
  }

  const candidatos = [objetivo, [objetivo[0], actual[1]] as const, [actual[0], objetivo[1]] as const].map(
    hastaDondeSePuede,
  )
  const distancia = (p: Punto) => Math.hypot(p[0] - objetivo[0], p[1] - objetivo[1])
  const mejor = candidatos.reduce((a, b) => (distancia(b) < distancia(a) ? b : a))
  return con(mejor)
}

/** Inserts a vertex at `p` in wall segment `segmento` (between points segmento and segmento + 1). */
export function agregarVertice(recipiente: Recipiente, segmento: number, p: Punto): Recipiente {
  const paredes = [...recipiente.paredes]
  paredes.splice(segmento + 1, 0, p)
  return { paredes }
}

/** Removes vertex `indice`. The rims (the opening's ends) can't be removed. */
export function quitarVertice(recipiente: Recipiente, indice: number): Recipiente {
  if (indice === 0 || indice === recipiente.paredes.length - 1) return recipiente
  return { paredes: recipiente.paredes.filter((_, i) => i !== indice) }
}
