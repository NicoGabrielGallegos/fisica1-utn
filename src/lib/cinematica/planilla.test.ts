import { describe, expect, it } from 'vitest'
import { resolverCuerpo } from './motor'
import { movimientoDe } from './movimiento'
import { simboloDe } from './notacion'
import { pasoLatex } from './pasos'
import {
  cantidadDeDatos,
  celdaDeVariable,
  claveCelda,
  datosDePlanilla,
  datosNecesarios,
  escribirCelda,
  leerCelda,
  variableDeCelda,
  type Planilla,
} from './planilla'

/** Starts at 4 m/s, speeds up at 1.5 m/s² for 4 s, then brakes at 2.5 m/s² until it stops. */
const ARRANCA_Y_FRENA: Planilla = {
  inicio: { t: 0, x: 0, vx: 4 },
  tramos: [{ datos: { ax: 1.5, dt: 4 } }, { datos: { ax: -2.5, vx: 0 } }],
}

describe('planilla', () => {
  it('se traduce al motor y queda completa', () => {
    const r = resolverCuerpo(datosDePlanilla(ARRANCA_Y_FRENA))
    expect(r.completo).toBe(true)
    expect(r.tramos[0].ejes.x?.vf).toBeCloseTo(10)
    expect(r.tramos[0].ejes.x?.xf).toBeCloseTo(28)
    expect(r.tramos[1].dt).toBeCloseTo(4)
    expect(r.tramos[1].ejes.x?.xf).toBeCloseTo(48)
  })

  it('cuenta los datos necesarios', () => {
    expect(datosNecesarios(ARRANCA_Y_FRENA)).toBe(7)
    expect(cantidadDeDatos(ARRANCA_Y_FRENA)).toBe(7)
  })

  it('cada variable tiene una sola celda, y vuelve a la misma variable', () => {
    const r = resolverCuerpo(datosDePlanilla(ARRANCA_Y_FRENA))
    const claves = new Set<string>()
    for (const tramo of [0, 1]) {
      for (const magnitud of ['t0', 'tf', 'dt'] as const) claves.add(claveCelda(celdaDeVariable({ tramo, magnitud })))
      for (const magnitud of ['x0', 'xf', 'dx', 'v0', 'vf', 'a'] as const)
        claves.add(claveCelda(celdaDeVariable({ tramo, eje: 'x', magnitud })))
    }
    // 3 instants × (t, x, v) + 2 segments × (a, Δt, Δx); the shared ends collapse.
    expect(claves.size).toBe(15)
    expect(r.faltan).toHaveLength(0)
    const fin = variableDeCelda({ instante: 1, campo: 'x' })
    expect(fin).toEqual({ tramo: 0, eje: 'x', magnitud: 'xf' })
  })

  it('escribe y borra celdas sin tocar las demás', () => {
    const p = escribirCelda(ARRANCA_Y_FRENA, { tramo: 1, campo: 'dt' }, 3)
    expect(leerCelda(p, { tramo: 1, campo: 'dt' })).toBe(3)
    expect(leerCelda(p, { instante: 2, campo: 'vx' })).toBe(0)
    const q = escribirCelda(p, { instante: 0, campo: 'vx' }, undefined)
    expect(leerCelda(q, { instante: 0, campo: 'vx' })).toBeUndefined()
    expect(leerCelda(ARRANCA_Y_FRENA, { instante: 0, campo: 'vx' })).toBe(4)
  })
})

/** Thrown at (15, 20) m/s from the ground, until it lands back on it. */
const TIRO_OBLICUO: Planilla = {
  inicio: { t: 0, x: 0, y: 0, vx: 15, vy: 20 },
  tramos: [{ datos: { ax: 0, ay: -10, y: 0 } }],
}

describe('planilla en el plano', () => {
  it('acopla los ejes por el Δt compartido', () => {
    const r = resolverCuerpo(datosDePlanilla(TIRO_OBLICUO, ['x', 'y']))
    expect(r.completo).toBe(true)
    // Δt from the y axis (landing), then the range along x.
    expect(r.tramos[0].dt).toBeCloseTo(4)
    expect(r.tramos[0].ejes.x?.xf).toBeCloseTo(60)
    expect(r.tramos[0].ejes.y?.vf).toBeCloseTo(-20)
  })

  const movimientoEnPlano = (p: Planilla) => movimientoDe(resolverCuerpo(datosDePlanilla(p, ['x', 'y'])), ['x', 'y'])!

  it('encuentra el punto más alto como máximo local', () => {
    const m = movimientoEnPlano(TIRO_OBLICUO)
    // v_y = 0 at t = 20/10 = 2 s, at y = 20·2 − 5·4 = 20 m and x = 30 m.
    const extremos = m.extremosLocales('y')
    expect(extremos).toHaveLength(1)
    expect(extremos[0].tipo).toBe('maximo')
    expect(extremos[0].t).toBeCloseTo(2)
    expect(m.posicion('y', extremos[0].t)).toBeCloseTo(20)
    expect(m.posicion('x', extremos[0].t)).toBeCloseTo(30)
  })

  it('los extremos del movimiento no son extremos locales', () => {
    const caida: Planilla = { inicio: { t: 0, x: 0, y: 45, vx: 0, vy: 0 }, tramos: [{ datos: { ax: 0, ay: -10, y: 0 } }] }
    expect(movimientoEnPlano(caida).extremosLocales('y')).toEqual([])
  })

  it('encuentra un mínimo', () => {
    // Going down at 10 m/s, braked by an upward 10 m/s²: lowest at t = 1 s, y = 15 m.
    const frenado: Planilla = { inicio: { t: 0, x: 0, y: 20, vx: 0, vy: -10 }, tramos: [{ datos: { ax: 0, ay: 10, dt: 2 } }] }
    const m = movimientoEnPlano(frenado)
    const extremos = m.extremosLocales('y')
    expect(extremos).toHaveLength(1)
    expect(extremos[0].tipo).toBe('minimo')
    expect(m.posicion('y', extremos[0].t)).toBeCloseTo(15)
  })

  it('un máximo entre dos tramos se cuenta una vez', () => {
    // Vertical throw split at the top (v_y = 0 ends the first segment).
    const partido: Planilla = {
      inicio: { t: 0, x: 0, y: 0, vx: 0, vy: 20 },
      tramos: [{ datos: { ax: 0, ay: -10, vy: 0 } }, { datos: { ax: 0, ay: -10, y: 0 } }],
    }
    const extremos = movimientoEnPlano(partido).extremosLocales('y')
    expect(extremos).toHaveLength(1)
    expect(extremos[0].tipo).toBe('maximo')
    expect(extremos[0].t).toBeCloseTo(2)
  })

  it('cuenta 5 datos para el inicio y 3 por tramo', () => {
    expect(datosNecesarios(TIRO_OBLICUO, 2)).toBe(8)
    expect(cantidadDeDatos(TIRO_OBLICUO)).toBe(8)
  })

  it('cada campo del eje y va a su variable y vuelve', () => {
    expect(variableDeCelda({ instante: 1, campo: 'y' })).toEqual({ tramo: 0, eje: 'y', magnitud: 'xf' })
    expect(variableDeCelda({ instante: 0, campo: 'vy' })).toEqual({ tramo: 0, eje: 'y', magnitud: 'v0' })
    expect(variableDeCelda({ tramo: 0, campo: 'dy' })).toEqual({ tramo: 0, eje: 'y', magnitud: 'dx' })
    expect(variableDeCelda({ tramo: 0, campo: 'ay' })).toEqual({ tramo: 0, eje: 'y', magnitud: 'a' })
    expect(celdaDeVariable({ tramo: 1, eje: 'y', magnitud: 'v0' })).toEqual({ instante: 1, campo: 'vy' })
    expect(celdaDeVariable({ tramo: 0, eje: 'y', magnitud: 'a' })).toEqual({ tramo: 0, campo: 'ay' })
    expect(celdaDeVariable({ tramo: 0, magnitud: 'tf' })).toEqual({ instante: 1, campo: 't' })
  })
})

describe('notación', () => {
  it('numera los instantes con varios tramos', () => {
    const n = { nTramos: 2, conEje: false }
    expect(simboloDe({ tramo: 1, eje: 'x', magnitud: 'x0' }, n)).toBe('x_{1}')
    expect(simboloDe({ tramo: 0, eje: 'x', magnitud: 'vf' }, n)).toBe('v_{1}')
    expect(simboloDe({ tramo: 1, magnitud: 'dt' }, n)).toBe('\\Delta t_{2}')
    expect(simboloDe({ tramo: 0, eje: 'x', magnitud: 'a' }, n)).toBe('a_{1}')
  })

  it('usa 0 y f con un solo tramo, y el eje en 2D', () => {
    expect(simboloDe({ tramo: 0, eje: 'x', magnitud: 'xf' }, { nTramos: 1, conEje: false })).toBe('x_{f}')
    expect(simboloDe({ tramo: 0, eje: 'y', magnitud: 'v0' }, { nTramos: 1, conEje: true })).toBe('v_{0y}')
    expect(simboloDe({ tramo: 0, eje: 'y', magnitud: 'a' }, { nTramos: 1, conEje: true })).toBe('a_{y}')
    expect(simboloDe({ tramo: 0, eje: 'y', magnitud: 'dx' }, { nTramos: 1, conEje: true })).toBe('\\Delta y')
  })
})

describe('pasos', () => {
  const r = resolverCuerpo(datosDePlanilla(ARRANCA_Y_FRENA))
  const notacion = { nTramos: 2, conEje: false }

  it('muestra fórmula, valores y resultado', () => {
    const paso = r.pasos.find((p) => p.variable.magnitud === 'vf' && p.variable.tramo === 0)!
    expect(pasoLatex(paso, r.tramos, notacion)).toBe(
      'v_{1} = v_{0} + a_{1}\\,\\Delta t_{1} = 4\\,\\text{m/s} + 1.5\\,\\text{m/s}^2 \\cdot 4\\,\\text{s} = 10\\,\\text{m/s}',
    )
  })

  it('pone entre paréntesis los negativos', () => {
    const paso = r.pasos.find((p) => p.variable.magnitud === 'dt' && p.variable.tramo === 1)!
    expect(pasoLatex(paso, r.tramos, notacion)).toContain('\\left(-2.5\\,\\text{m/s}^2\\right)')
  })

  it('omite la continuidad', () => {
    const paso = r.pasos.find((p) => p.formula === 'continuidad')!
    expect(pasoLatex(paso, r.tramos, notacion)).toBeNull()
  })

  it('muestra la cuadrática con la incógnita sin reemplazar', () => {
    const s = resolverCuerpo(
      datosDePlanilla({ inicio: { t: 0, x: 0, vx: 10 }, tramos: [{ datos: { ax: -2, x: 16 } }] }),
    )
    const paso = s.pasos.find((p) => p.formula === 'dt_cuadratica_v0')!
    const latex = pasoLatex(paso, s.tramos, { nTramos: 1, conEje: false })!
    expect(latex).toContain('\\Delta t^2')
    expect(latex).toContain('\\Delta t = 2\\,\\text{s}')
    expect(latex).toContain('la otra raíz es } 8\\,\\text{s}')
  })
})

describe('extremos', () => {
  it('incluye el punto de retorno', () => {
    // Up at 10 m/s against −2 m/s² for 8 s: turns around at x = 25 m and ends at 16 m.
    const r = resolverCuerpo(datosDePlanilla({ inicio: { t: 0, x: 0, vx: 10 }, tramos: [{ datos: { ax: -2, dt: 8 } }] }))
    const m = movimientoDe(r, ['x'])!
    const [min, max] = m.extremos('x')
    expect(min).toBeCloseTo(0)
    expect(max).toBeCloseTo(25)
  })
})
