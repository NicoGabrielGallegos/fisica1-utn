import type { Planilla } from '../../../lib/cinematica/planilla'

export interface EjemploPlano {
  id: string
  nombre: string
  /** The bodies' sheets, in order (A, B…), for a given g (m/s², positive). */
  cuerpos: (g: number) => Planilla[]
}

/** A segment under gravity alone that ends when the body reaches `fin` (e.g. the ground, y = 0). */
const caida = (g: number, fin: Planilla['tramos'][number]['datos']) => ({ datos: { ax: 0, ay: -g, ...fin } })

/** Ready-made situations to load, each showing a different combination of data. */
export const EJEMPLOS_PLANO: EjemploPlano[] = [
  {
    id: 'tiro-oblicuo',
    nombre: 'Tiro oblicuo desde el piso',
    cuerpos: (g) => [{ inicio: { t: 0, x: 0, y: 0, vx: 15, vy: 20 }, tramos: [caida(g, { y: 0 })] }],
  },
  {
    id: 'tiro-vertical',
    nombre: 'Tiro vertical: sube, se detiene y vuelve',
    cuerpos: (g) => [
      { inicio: { t: 0, x: 0, y: 0, vx: 0, vy: 25 }, tramos: [caida(g, { vy: 0 }), caida(g, { y: 0 })] },
    ],
  },
  {
    id: 'caida-libre',
    nombre: 'Caída libre desde 45 m',
    cuerpos: (g) => [{ inicio: { t: 0, x: 0, y: 45, vx: 0, vy: 0 }, tramos: [caida(g, { y: 0 })] }],
  },
  {
    id: 'tiro-horizontal',
    nombre: 'Tiro horizontal desde un acantilado',
    cuerpos: (g) => [{ inicio: { t: 0, x: 0, y: 30, vx: 12, vy: 0 }, tramos: [caida(g, { y: 0 })] }],
  },
  {
    id: 'pasa-dos-veces',
    nombre: 'Pasa dos veces por la misma altura',
    cuerpos: (g) => [{ inicio: { t: 0, x: 0, y: 0, vx: 8, vy: 20 }, tramos: [caida(g, { y: 15 })] }],
  },
  {
    id: 'velocidad-inicial',
    nombre: '¿Con qué velocidad hay que lanzarlo?',
    cuerpos: (g) => [{ inicio: { t: 0, x: 0, y: 0 }, tramos: [caida(g, { x: 40, y: 0, dt: 3 })] }],
  },
  {
    id: 'cohete',
    nombre: 'Cohete que se queda sin combustible',
    cuerpos: (g) => [
      {
        inicio: { t: 0, x: 0, y: 0, vx: 2, vy: 0 },
        tramos: [{ datos: { ax: 0, ay: 15, dt: 4 } }, caida(g, { y: 0 })],
      },
    ],
  },
  {
    id: 'mismo-alcance',
    nombre: 'Mismo alcance con 30° y con 60°',
    cuerpos: (g) => [
      { inicio: { t: 0, x: 0, y: 0, vx: 17.32, vy: 10 }, tramos: [caida(g, { y: 0 })] },
      { inicio: { t: 0, x: 0, y: 0, vx: 10, vy: 17.32 }, tramos: [caida(g, { y: 0 })] },
    ],
  },
]
