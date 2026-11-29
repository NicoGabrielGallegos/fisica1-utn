/**
 * Plane geometry for container cross-sections. Pure functions, metres, y up.
 */

export type Punto = readonly [number, number]

export interface Limites {
  xMin: number
  xMax: number
  yMin: number
  yMax: number
}

export function limitesDe(puntos: readonly Punto[]): Limites {
  const xs = puntos.map(([x]) => x)
  const ys = puntos.map(([, y]) => y)
  return { xMin: Math.min(...xs), xMax: Math.max(...xs), yMin: Math.min(...ys), yMax: Math.max(...ys) }
}

/** Signed area (shoelace formula): positive when the vertices go counterclockwise. */
export function areaConSigno(poligono: readonly Punto[]): number {
  let doble = 0
  for (let i = 0; i < poligono.length; i++) {
    const [x1, y1] = poligono[i]
    const [x2, y2] = poligono[(i + 1) % poligono.length]
    doble += x1 * y2 - x2 * y1
  }
  return doble / 2
}

/** Area of a simple polygon. */
export function area(poligono: readonly Punto[]): number {
  return Math.abs(areaConSigno(poligono))
}

/** Whether `p` lies inside the polygon (even-odd ray casting). */
export function contiene(poligono: readonly Punto[], [px, py]: Punto): boolean {
  let dentro = false
  for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i++) {
    const [xi, yi] = poligono[i]
    const [xj, yj] = poligono[j]
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) dentro = !dentro
  }
  return dentro
}

/**
 * Part of the polygon at or below the horizontal line y = `corte`
 * (Sutherland–Hodgman against one half-plane). On a concave polygon whose
 * lower part splits into pieces, the pieces come back joined by zero-width
 * edges along the cut line, which still fill correctly.
 */
export function recortarDebajo(poligono: readonly Punto[], corte: number): Punto[] {
  const resultado: Punto[] = []
  for (let i = 0; i < poligono.length; i++) {
    const actual = poligono[i]
    const siguiente = poligono[(i + 1) % poligono.length]
    const actualDentro = actual[1] <= corte
    const siguienteDentro = siguiente[1] <= corte
    if (actualDentro) resultado.push(actual)
    if (actualDentro !== siguienteDentro) {
      const t = (corte - actual[1]) / (siguiente[1] - actual[1])
      resultado.push([actual[0] + t * (siguiente[0] - actual[0]), corte])
    }
  }
  return resultado
}

/** Part of the polygon at or above y = `corte` (Sutherland–Hodgman; same caveat as recortarDebajo). */
export function recortarArriba(poligono: readonly Punto[], corte: number): Punto[] {
  const espejado = poligono.map(([x, y]) => [x, -y] as const)
  return recortarDebajo(espejado, -corte).map(([x, y]) => [x, -y] as const)
}

/**
 * The separate pieces of a simple polygon that lie above y = `corte`, each as
 * its own polygon (unlike recortarArriba, which joins them with zero-width
 * edges). Needed to tell apart air pockets from the rest of a container.
 *
 * The outline is walked with the crossing points inserted. Each piece is made
 * of arcs of the outline above the line, joined by stretches of the line: the
 * stretch that starts where an arc dips below the line ends at the next
 * crossing along the line (crossings sorted by x pair up as inside stretches).
 */
export function piezasArriba(poligono: readonly Punto[], corte: number): Punto[][] {
  const arriba = (p: Punto) => p[1] >= corte
  const nodos: { p: Punto; cruce: boolean }[] = []
  for (let i = 0; i < poligono.length; i++) {
    const a = poligono[i]
    const b = poligono[(i + 1) % poligono.length]
    nodos.push({ p: a, cruce: false })
    if (arriba(a) !== arriba(b)) {
      const t = (corte - a[1]) / (b[1] - a[1])
      nodos.push({ p: [a[0] + t * (b[0] - a[0]), corte], cruce: true })
    }
  }

  const cruces = nodos.flatMap((nodo, i) => (nodo.cruce ? [i] : []))
  if (cruces.length === 0) return arriba(poligono[0]) ? [[...poligono]] : []

  const porX = [...cruces].sort((i, j) => nodos[i].p[0] - nodos[j].p[0])
  const pareja = new Map<number, number>()
  for (let k = 0; k + 1 < porX.length; k += 2) {
    pareja.set(porX[k], porX[k + 1])
    pareja.set(porX[k + 1], porX[k])
  }

  const m = nodos.length
  /** A crossing where the outline goes up, i.e. where an arc above the line starts. */
  const empiezaArco = (i: number) => arriba(nodos[(i + 1) % m].p) && !nodos[(i + 1) % m].cruce
  const usados = new Set<number>()
  const piezas: Punto[][] = []

  for (const inicio of cruces) {
    if (!empiezaArco(inicio) || usados.has(inicio)) continue
    const pieza: Punto[] = []
    let i = inicio
    let vueltas = 0
    do {
      usados.add(i)
      pieza.push(nodos[i].p)
      let j = (i + 1) % m
      while (!nodos[j].cruce) {
        pieza.push(nodos[j].p)
        j = (j + 1) % m
      }
      pieza.push(nodos[j].p)
      const siguiente = pareja.get(j)
      if (siguiente === undefined) break
      i = siguiente
    } while (i !== inicio && ++vueltas < m)
    piezas.push(pieza)
  }
  return piezas
}

/** Total area of the polygon above y = `corte`. */
export function areaArriba(poligono: readonly Punto[], corte: number): number {
  return piezasArriba(poligono, corte).reduce((suma, pieza) => suma + area(pieza), 0)
}

/** Pieces [x0, x1] of the line y = `altura` that lie inside the polygon, left to right. */
export function tramosHorizontales(poligono: readonly Punto[], altura: number): [number, number][] {
  const cruces: number[] = []
  for (let i = 0; i < poligono.length; i++) {
    const [x1, y1] = poligono[i]
    const [x2, y2] = poligono[(i + 1) % poligono.length]
    if (y1 > altura !== y2 > altura) cruces.push(x1 + ((altura - y1) * (x2 - x1)) / (y2 - y1))
  }
  cruces.sort((a, b) => a - b)
  const tramos: [number, number][] = []
  for (let i = 0; i + 1 < cruces.length; i += 2) tramos.push([cruces[i], cruces[i + 1]])
  return tramos
}

function puntoMasCercanoEnSegmento([px, py]: Punto, [ax, ay]: Punto, [bx, by]: Punto): Punto {
  const dx = bx - ax
  const dy = by - ay
  const largo2 = dx * dx + dy * dy
  const t = largo2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / largo2))
  return [ax + t * dx, ay + t * dy]
}

/** Closest point to `p` on the polygon's outline. */
export function puntoMasCercanoEnBorde(poligono: readonly Punto[], p: Punto): Punto {
  let mejor: Punto = poligono[0]
  let mejorDistancia = Infinity
  for (let i = 0; i < poligono.length; i++) {
    const q = puntoMasCercanoEnSegmento(p, poligono[i], poligono[(i + 1) % poligono.length])
    const d = Math.hypot(q[0] - p[0], q[1] - p[1])
    if (d < mejorDistancia) {
      mejorDistancia = d
      mejor = q
    }
  }
  return mejor
}

function orientacion(a: Punto, b: Punto, c: Punto): number {
  return Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]))
}

/** Whether segments ab and cd properly cross (touching at an endpoint doesn't count). */
function seCruzan(a: Punto, b: Punto, c: Punto, d: Punto): boolean {
  return orientacion(a, b, c) * orientacion(a, b, d) < 0 && orientacion(c, d, a) * orientacion(c, d, b) < 0
}

/** Whether a closed polygon has no self-intersections between non-adjacent edges. */
export function esSimple(poligono: readonly Punto[]): boolean {
  const n = poligono.length
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue
      if (seCruzan(poligono[i], poligono[(i + 1) % n], poligono[j], poligono[(j + 1) % n])) return false
    }
  }
  return true
}
