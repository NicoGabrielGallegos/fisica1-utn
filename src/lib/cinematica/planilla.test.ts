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
  inicio: { t: 0, x: 0, v: 4 },
  tramos: [{ datos: { a: 1.5, dt: 4 } }, { datos: { a: -2.5, v: 0 } }],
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
    expect(leerCelda(p, { instante: 2, campo: 'v' })).toBe(0)
    const q = escribirCelda(p, { instante: 0, campo: 'v' }, undefined)
    expect(leerCelda(q, { instante: 0, campo: 'v' })).toBeUndefined()
    expect(leerCelda(ARRANCA_Y_FRENA, { instante: 0, campo: 'v' })).toBe(4)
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
      datosDePlanilla({ inicio: { t: 0, x: 0, v: 10 }, tramos: [{ datos: { a: -2, x: 16 } }] }),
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
    const r = resolverCuerpo(datosDePlanilla({ inicio: { t: 0, x: 0, v: 10 }, tramos: [{ datos: { a: -2, dt: 8 } }] }))
    const m = movimientoDe(r, ['x'])!
    const [min, max] = m.extremos('x')
    expect(min).toBeCloseTo(0)
    expect(max).toBeCloseTo(25)
  })
})
