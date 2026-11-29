/**
 * Geometric solids used across the fluids simulations: densidad (volume from
 * dimensions) and, later, empuje (submerged volume for a given water line).
 * Pure logic, SI units (metres), no rendering.
 */

export type TipoSolido = 'esfera' | 'cubo' | 'prisma' | 'cilindro' | 'cono'

export type Dimensiones = Record<string, number>

export interface DimensionDef {
  id: string
  nombre: string
  /** LaTeX symbol, e.g. 'r'. */
  simbolo: string
}

export interface DefSolido {
  tipo: TipoSolido
  nombre: string
  articulo: 'el' | 'la'
  dimensiones: DimensionDef[]
  volumen: (d: Dimensiones) => number
  /** Symbolic volume formula, using `@dim@` placeholders for the dimensions. */
  formulaVolumen: string
  /**
   * Shape of the body when it is created from scratch (e.g. when switching
   * shapes): dimensions for a reference size, later scaled uniformly to hit
   * the wanted volume.
   */
  proporciones: Dimensiones
}

const DIM_RADIO: DimensionDef = { id: 'r', nombre: 'Radio', simbolo: 'r' }
const DIM_ALTURA: DimensionDef = { id: 'h', nombre: 'Altura', simbolo: 'h' }

export const SOLIDOS: Record<TipoSolido, DefSolido> = {
  esfera: {
    tipo: 'esfera',
    nombre: 'Esfera',
    articulo: 'la',
    dimensiones: [DIM_RADIO],
    volumen: ({ r }) => (4 / 3) * Math.PI * r ** 3,
    formulaVolumen: '\\tfrac{4}{3}\\pi\\, @r@^3',
    proporciones: { r: 1 },
  },
  cubo: {
    tipo: 'cubo',
    nombre: 'Cubo',
    articulo: 'el',
    dimensiones: [{ id: 'a', nombre: 'Arista', simbolo: 'a' }],
    volumen: ({ a }) => a ** 3,
    formulaVolumen: '@a@^3',
    proporciones: { a: 1 },
  },
  prisma: {
    tipo: 'prisma',
    nombre: 'Prisma rectangular',
    articulo: 'el',
    dimensiones: [
      { id: 'a', nombre: 'Ancho', simbolo: 'a' },
      { id: 'b', nombre: 'Profundidad', simbolo: 'b' },
      { id: 'c', nombre: 'Alto', simbolo: 'c' },
    ],
    volumen: ({ a, b, c }) => a * b * c,
    formulaVolumen: '@a@ \\cdot @b@ \\cdot @c@',
    proporciones: { a: 1.6, b: 1, c: 0.8 },
  },
  cilindro: {
    tipo: 'cilindro',
    nombre: 'Cilindro',
    articulo: 'el',
    dimensiones: [DIM_RADIO, DIM_ALTURA],
    volumen: ({ r, h }) => Math.PI * r ** 2 * h,
    formulaVolumen: '\\pi\\, @r@^2 \\cdot @h@',
    proporciones: { r: 0.5, h: 1.2 },
  },
  cono: {
    tipo: 'cono',
    nombre: 'Cono',
    articulo: 'el',
    dimensiones: [DIM_RADIO, DIM_ALTURA],
    volumen: ({ r, h }) => (1 / 3) * Math.PI * r ** 2 * h,
    formulaVolumen: '\\tfrac{1}{3}\\pi\\, @r@^2 \\cdot @h@',
    proporciones: { r: 0.5, h: 1.2 },
  },
}

export const TIPOS_SOLIDO = Object.keys(SOLIDOS) as TipoSolido[]

export interface Solido {
  tipo: TipoSolido
  dims: Dimensiones
}

export function volumenDe(solido: Solido): number {
  return SOLIDOS[solido.tipo].volumen(solido.dims)
}

/** Scales every dimension by the same factor so the solid ends up with volume `v`. */
export function escalarAVolumen(solido: Solido, v: number): Solido {
  const k = Math.cbrt(v / volumenDe(solido))
  const dims: Dimensiones = {}
  for (const [id, value] of Object.entries(solido.dims)) dims[id] = value * k
  return { tipo: solido.tipo, dims }
}

/** A brand-new solid of the given type, with its default proportions and volume `v`. */
export function solidoConVolumen(tipo: TipoSolido, v: number): Solido {
  return escalarAVolumen({ tipo, dims: { ...SOLIDOS[tipo].proporciones } }, v)
}
