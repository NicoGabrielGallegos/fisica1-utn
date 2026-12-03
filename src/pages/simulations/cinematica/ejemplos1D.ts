import type { Planilla } from '../../../lib/cinematica/planilla'

export interface Ejemplo1D {
  id: string
  nombre: string
  /** The bodies' sheets, in order (A, B…). */
  cuerpos: Planilla[]
}

/** Ready-made situations to load, each showing a different combination of data. */
export const EJEMPLOS_1D: Ejemplo1D[] = [
  {
    id: 'arranca-viaja-frena',
    nombre: 'Arranca, viaja y frena',
    cuerpos: [
      {
        inicio: { t: 0, x: 0, vx: 0 },
        tramos: [{ datos: { ax: 2, dt: 5 } }, { datos: { ax: 0, dt: 4 } }, { datos: { ax: -2.5, vx: 0 } }],
      },
    ],
  },
  {
    id: 'frenado',
    nombre: 'Frena hasta detenerse',
    cuerpos: [{ inicio: { t: 0, x: 0, vx: 20 }, tramos: [{ datos: { ax: -4, vx: 0 } }] }],
  },
  {
    id: 'aceleracion-desconocida',
    nombre: 'Aceleración a partir de la distancia y el tiempo',
    cuerpos: [{ inicio: { t: 0, x: 0, vx: 5 }, tramos: [{ datos: { dx: 40, dt: 4 } }] }],
  },
  {
    id: 'pasa-dos-veces',
    nombre: 'Pasa dos veces por el mismo punto',
    cuerpos: [{ inicio: { t: 0, x: 0, vx: 10 }, tramos: [{ datos: { ax: -2, x: 16 } }] }],
  },
  {
    id: 'ida-y-vuelta',
    nombre: 'Va, se frena y vuelve',
    cuerpos: [{ inicio: { t: 0, x: 0, vx: 12 }, tramos: [{ datos: { ax: -3, x: 0 } }] }],
  },
  {
    id: 'dos-moviles',
    nombre: 'Dos móviles en sentidos opuestos',
    cuerpos: [
      { inicio: { t: 0, x: 0, vx: 0 }, tramos: [{ datos: { ax: 1.5, dt: 10 } }] },
      { inicio: { t: 0, x: 100, vx: -6 }, tramos: [{ datos: { ax: 0, dt: 10 } }] },
    ],
  },
]
