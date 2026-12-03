import type { Campo } from '../../../lib/cinematica/planilla'
import { fromSI, toSI, type UnitKind } from '../../../lib/units'

/** Units the kinematics simulations show their quantities in. */
export interface Unidades {
  length: string
  time: string
  speed: string
  acceleration: string
}

export type ClaseUnidad = keyof Unidades

export const UNIDADES_SI: Unidades = { length: 'm', time: 's', speed: 'm/s', acceleration: 'm/s^2' }

export const NOMBRE_CLASE: Record<ClaseUnidad, string> = {
  length: 'Longitud',
  time: 'Tiempo',
  speed: 'Velocidad',
  acceleration: 'Aceleración',
}

export const CLASE_DE_CAMPO: Record<Campo, ClaseUnidad & UnitKind> = {
  t: 'time',
  x: 'length',
  y: 'length',
  vx: 'speed',
  vy: 'speed',
  dt: 'time',
  dx: 'length',
  dy: 'length',
  ax: 'acceleration',
  ay: 'acceleration',
}

/**
 * How many display units one SI unit is: every unit offered here is a plain
 * multiple of the SI one, so converting a whole curve is a multiplication.
 */
export function factorDe(clase: ClaseUnidad, unidades: Unidades): number {
  return fromSI(1, unidades[clase], clase)
}

export function aSI(valor: number, clase: ClaseUnidad, unidades: Unidades): number {
  return toSI(valor, unidades[clase], clase)
}
