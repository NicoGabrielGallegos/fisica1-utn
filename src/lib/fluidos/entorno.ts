/**
 * Shared physical context for every fluids simulation (hidrostática now,
 * hidrodinámica later). Everything is in SI units.
 */

export interface Entorno {
  /** Gravitational acceleration, m/s². */
  g: number
  /** Atmospheric pressure acting on every free surface, Pa. */
  pAtm: number
}

/** Earth at sea level. g = 9.81 matches the course's Pe(H₂O) = 9810 N/m³. */
export const ENTORNO_TIERRA: Entorno = { g: 9.81, pAtm: 101325 }

export interface Material {
  id: string
  nombre: string
  /** Density, kg/m³. */
  rho: number
}

/** Liquids a container can be filled with. */
export const FLUIDOS: Material[] = [
  { id: 'aceite', nombre: 'Aceite', rho: 920 },
  { id: 'agua', nombre: 'Agua', rho: 1000 },
  { id: 'agua-de-mar', nombre: 'Agua de mar', rho: 1025 },
  { id: 'glicerina', nombre: 'Glicerina', rho: 1260 },
  { id: 'mercurio', nombre: 'Mercurio', rho: 13600 },
]

export const AGUA = FLUIDOS.find((f) => f.id === 'agua')!

/** Solid materials a body can be made of, ordered by density. */
export const MATERIALES_SOLIDOS: Material[] = [
  { id: 'corcho', nombre: 'Corcho', rho: 240 },
  { id: 'madera', nombre: 'Madera (pino)', rho: 500 },
  { id: 'hielo', nombre: 'Hielo', rho: 917 },
  { id: 'aluminio', nombre: 'Aluminio', rho: 2700 },
  { id: 'hierro', nombre: 'Hierro', rho: 7870 },
  { id: 'plomo', nombre: 'Plomo', rho: 11340 },
  { id: 'oro', nombre: 'Oro', rho: 19300 },
]
