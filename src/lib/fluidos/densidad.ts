/**
 * Densidad simulation logic: a body with mass m, volume V (given by its
 * shape's dimensions) and density ρ = m / V. One of the three is locked; when
 * the user moves another one, the remaining one adjusts so ρ = m / V still
 * holds.
 */

import { escalarAVolumen, solidoConVolumen, volumenDe, type Solido, type TipoSolido } from './solidos'

export type Magnitud = 'masa' | 'volumen' | 'densidad'

export interface Cuerpo {
  solido: Solido
  /** kg */
  masa: number
}

/** Allowed ranges, SI. Dimensions are bounded so the body stays drawable. */
export const LIMITES = {
  dimension: [0.005, 0.5],
  masa: [1e-4, 5000],
  densidad: [10, 25000],
} as const satisfies Record<string, readonly [number, number]>

export function densidadDe(cuerpo: Cuerpo): number {
  return cuerpo.masa / volumenDe(cuerpo.solido)
}

/**
 * Which quantity stays put while `movida` changes. Normally the locked one;
 * but the locked quantity can be edited too (it's locked *at the value the
 * user wants*), and then the material is kept — density — or, when density
 * itself is being edited, the volume ("same body, another material").
 */
export function fijaAlMover(movida: Magnitud, fija: Magnitud): Magnitud {
  if (movida !== fija) return fija
  return movida === 'densidad' ? 'volumen' : 'densidad'
}

/** The quantity that changes when `movida` is moved while `fija` is locked. */
export function magnitudQueSeAjusta(movida: Magnitud, fija: Magnitud): Magnitud {
  const quieta = fijaAlMover(movida, fija)
  return (['masa', 'volumen', 'densidad'] as const).find((m) => m !== movida && m !== quieta)!
}

function enRango(value: number, [min, max]: readonly [number, number]): boolean {
  const tolerance = 1e-9
  return value >= min * (1 - tolerance) && value <= max * (1 + tolerance)
}

export function esValido(cuerpo: Cuerpo): boolean {
  return (
    Object.values(cuerpo.solido.dims).every((d) => enRango(d, LIMITES.dimension)) &&
    enRango(cuerpo.masa, LIMITES.masa) &&
    enRango(densidadDe(cuerpo), LIMITES.densidad)
  )
}

/**
 * Applies `aplicar(hasta)` if the result is valid. Otherwise moves as far as
 * possible from `desde` (assumed valid) towards `hasta` without leaving the
 * allowed ranges. Every quantity here is monotonic in the input along that
 * path, so the valid inputs form an interval and bisection finds its edge.
 */
function ajustar(aplicar: (x: number) => Cuerpo, desde: number, hasta: number): Cuerpo {
  const objetivo = aplicar(hasta)
  if (esValido(objetivo)) return objetivo

  let valido = desde
  let invalido = hasta
  for (let i = 0; i < 60; i++) {
    const medio = (valido + invalido) / 2
    if (esValido(aplicar(medio))) valido = medio
    else invalido = medio
  }
  return aplicar(valido)
}

export function cambiarMasa(cuerpo: Cuerpo, masa: number, fija: Magnitud): Cuerpo {
  if (fija === 'masa') return cuerpo
  const rho = densidadDe(cuerpo)
  const aplicar = (m: number): Cuerpo =>
    fija === 'densidad' ? { solido: escalarAVolumen(cuerpo.solido, m / rho), masa: m } : { ...cuerpo, masa: m }
  return ajustar(aplicar, cuerpo.masa, masa)
}

/**
 * With density locked this behaves as if volume were locked: it's how a
 * material preset is applied ("same body, different material").
 */
export function cambiarDensidad(cuerpo: Cuerpo, densidad: number, fija: Magnitud): Cuerpo {
  const volumen = volumenDe(cuerpo.solido)
  const aplicar = (rho: number): Cuerpo =>
    fija === 'masa'
      ? { solido: escalarAVolumen(cuerpo.solido, cuerpo.masa / rho), masa: cuerpo.masa }
      : { ...cuerpo, masa: rho * volumen }
  return ajustar(aplicar, densidadDe(cuerpo), densidad)
}

export function cambiarVolumen(cuerpo: Cuerpo, volumen: number, fija: Magnitud): Cuerpo {
  if (fija === 'volumen') return cuerpo
  const rho = densidadDe(cuerpo)
  const aplicar = (v: number): Cuerpo => ({
    solido: escalarAVolumen(cuerpo.solido, v),
    masa: fija === 'densidad' ? rho * v : cuerpo.masa,
  })
  return ajustar(aplicar, volumenDe(cuerpo.solido), volumen)
}

export function cambiarDimension(cuerpo: Cuerpo, id: string, valor: number, fija: Magnitud): Cuerpo {
  if (fija === 'volumen') return cuerpo
  const rho = densidadDe(cuerpo)
  const aplicar = (x: number): Cuerpo => {
    const solido = { ...cuerpo.solido, dims: { ...cuerpo.solido.dims, [id]: x } }
    return { solido, masa: fija === 'densidad' ? rho * volumenDe(solido) : cuerpo.masa }
  }
  return ajustar(aplicar, cuerpo.solido.dims[id], valor)
}

/**
 * Swaps the shape while keeping volume, mass and density, so the student sees
 * that density doesn't depend on shape. Only if the new shape can't reach that
 * volume within the dimension limits does the volume change (keeping density).
 */
export function cambiarForma(cuerpo: Cuerpo, tipo: TipoSolido): Cuerpo {
  const volumen = volumenDe(cuerpo.solido)
  const rho = densidadDe(cuerpo)
  const solido = solidoConVolumen(tipo, volumen)

  const dims = Object.values(solido.dims)
  const [min, max] = LIMITES.dimension
  const k = Math.min(Math.max(1, min / Math.min(...dims)), max / Math.max(...dims))
  if (k === 1) return { solido, masa: cuerpo.masa }

  const ajustado = escalarAVolumen(solido, volumen * k ** 3)
  return { solido: ajustado, masa: rho * volumenDe(ajustado) }
}
