import { LIMITES, type Magnitud } from '../../../lib/fluidos/densidad'
import type { UnitKind } from '../../../lib/units'

export interface DefMagnitud {
  nombre: string
  articulo: 'el' | 'la'
  simbolo: string
  kind: UnitKind
  /** LaTeX of the SI unit, used in the derivation. */
  unidadSI: string
  /** Slider range, SI. */
  rango: readonly [number, number]
}

export const MAGNITUDES: Record<Magnitud, DefMagnitud> = {
  masa: { nombre: 'Masa', articulo: 'la', simbolo: 'm', kind: 'mass', unidadSI: '\\text{kg}', rango: LIMITES.masa },
  volumen: {
    nombre: 'Volumen',
    articulo: 'el',
    simbolo: 'V',
    kind: 'volume',
    unidadSI: '\\text{m}^3',
    rango: [1e-7, 0.5],
  },
  densidad: {
    nombre: 'Densidad',
    articulo: 'la',
    simbolo: '\\rho',
    kind: 'density',
    unidadSI: '\\text{kg/m}^3',
    rango: LIMITES.densidad,
  },
}

export const ORDEN_MAGNITUDES: Magnitud[] = ['masa', 'volumen', 'densidad']
