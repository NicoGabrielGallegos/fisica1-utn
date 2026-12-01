import { describe, expect, it } from 'vitest'
import { resolverCuerpo, type DatosEje, type DatosTramo, type Variable } from './motor'
import { movimientoDe } from './movimiento'

const G = 9.8

/** A 1D segment on the x axis. */
function tramo1D(datos: DatosEje & { t0?: number; tf?: number; dt?: number; raiz?: number }): DatosTramo {
  const { t0, tf, dt, raiz, ...eje } = datos
  return { t0, tf, dt, raiz, ejes: { x: eje } }
}

const nombre = (v: Variable) => (v.eje ? `${v.tramo}.${v.eje}.${v.magnitud}` : `${v.tramo}.${v.magnitud}`)

describe('un tramo en 1D', () => {
  it('MRU: posición final a partir de la velocidad y el tiempo', () => {
    const r = resolverCuerpo({ ejes: ['x'], tramos: [tramo1D({ t0: 0, dt: 10, x0: 0, v0: 5, a: 0 })] })
    expect(r.completo).toBe(true)
    expect(r.tramos[0].ejes.x!.xf).toBeCloseTo(50)
    expect(r.tramos[0].tf).toBeCloseTo(10)
    expect(r.origen({ tramo: 0, eje: 'x', magnitud: 'v0' })).toBe('dato')
    expect(r.origen({ tramo: 0, eje: 'x', magnitud: 'xf' })).toBe('calculado')
  })

  it('MRUV: un auto frena hasta detenerse', () => {
    const r = resolverCuerpo({ ejes: ['x'], tramos: [tramo1D({ t0: 0, x0: 0, v0: 20, vf: 0, a: -4 })] })
    expect(r.completo).toBe(true)
    expect(r.tramos[0].dt).toBeCloseTo(5)
    expect(r.tramos[0].ejes.x!.xf).toBeCloseTo(50)
  })

  it('MRUV: arranca del reposo y recorre una distancia dada (cuadrática)', () => {
    const r = resolverCuerpo({ ejes: ['x'], tramos: [tramo1D({ t0: 0, x0: 0, xf: 100, v0: 0, a: 2 })] })
    expect(r.completo).toBe(true)
    expect(r.tramos[0].dt).toBeCloseTo(10)
    expect(r.tramos[0].ejes.x!.vf).toBeCloseTo(20)
    const paso = r.pasos.find((p) => p.formula === 'dt_cuadratica_v0')
    expect(paso?.raices).toEqual([10])
  })

  it('el instante inicial no tiene por qué ser cero', () => {
    const r = resolverCuerpo({ ejes: ['x'], tramos: [tramo1D({ tf: 12, x0: 0, v0: 3, vf: 9, a: 2 })] })
    expect(r.completo).toBe(true)
    expect(r.tramos[0].t0).toBeCloseTo(9)
  })

  it('despeja la velocidad inicial hacia atrás', () => {
    const r = resolverCuerpo({ ejes: ['x'], tramos: [tramo1D({ t0: 0, dt: 4, x0: 10, xf: 50, a: 1 })] })
    expect(r.completo).toBe(true)
    // 40 = v0·4 + ½·1·16  →  v0 = 8
    expect(r.tramos[0].ejes.x!.v0).toBeCloseTo(8)
    expect(r.tramos[0].ejes.x!.vf).toBeCloseTo(12)
  })
})

describe('varios tramos', () => {
  it('acelera y después sigue a velocidad constante', () => {
    const r = resolverCuerpo({
      ejes: ['x'],
      tramos: [tramo1D({ t0: 0, dt: 5, x0: 0, v0: 0, a: 2 }), tramo1D({ dt: 10, a: 0 })],
    })
    expect(r.completo).toBe(true)
    expect(r.tramos[0].ejes.x!.xf).toBeCloseTo(25)
    expect(r.tramos[1].ejes.x!.v0).toBeCloseTo(10)
    expect(r.tramos[1].ejes.x!.xf).toBeCloseTo(125)
    expect(r.tramos[1].tf).toBeCloseTo(15)
  })

  it('propaga hacia atrás desde el último tramo', () => {
    // Segment 2 fixes its own start velocity; segment 1 gets vf from it by continuity.
    const r = resolverCuerpo({
      ejes: ['x'],
      tramos: [tramo1D({ t0: 0, x0: 0, v0: 0, a: 2 }), tramo1D({ v0: 10, a: -1, vf: 0 })],
    })
    expect(r.completo).toBe(true)
    expect(r.tramos[0].dt).toBeCloseTo(5)
    expect(r.tramos[1].dt).toBeCloseTo(10)
    expect(r.tramos[1].ejes.x!.xf).toBeCloseTo(25 + 50)
  })

  it('arranca, viaja y frena: tres tramos', () => {
    const r = resolverCuerpo({
      ejes: ['x'],
      tramos: [
        tramo1D({ t0: 0, x0: 0, v0: 0, vf: 30, a: 3 }),
        tramo1D({ dt: 20, a: 0 }),
        tramo1D({ vf: 0, a: -5 }),
      ],
    })
    expect(r.completo).toBe(true)
    expect(r.tramos[0].ejes.x!.xf).toBeCloseTo(150)
    expect(r.tramos[1].ejes.x!.xf).toBeCloseTo(750)
    expect(r.tramos[2].ejes.x!.xf).toBeCloseTo(840)
    expect(r.tramos[2].tf).toBeCloseTo(10 + 20 + 6)
  })

  it('incógnitas solapadas entre tramos: no lo resuelve la propagación (queda para el resolvedor numérico)', () => {
    // Total time and total distance known, switch time unknown.
    const r = resolverCuerpo({
      ejes: ['x'],
      tramos: [tramo1D({ t0: 0, x0: 0, v0: 0, a: 2 }), tramo1D({ tf: 15, xf: 125, a: 0 })],
    })
    expect(r.completo).toBe(false)
    expect(r.problemas).toEqual([])
    expect(r.faltan.map(nombre)).toContain('0.dt')
  })
})

describe('dos dimensiones: el Δt compartido acopla los ejes', () => {
  it('tiro oblicuo desde el piso', () => {
    const r = resolverCuerpo({
      ejes: ['x', 'y'],
      tramos: [
        {
          t0: 0,
          ejes: {
            x: { x0: 0, v0: 10, a: 0 },
            y: { x0: 0, v0: 20, a: -10, xf: 0 },
          },
        },
      ],
    })
    expect(r.completo).toBe(true)
    expect(r.tramos[0].dt).toBeCloseTo(4)
    expect(r.tramos[0].ejes.x!.xf).toBeCloseTo(40)
    expect(r.tramos[0].ejes.y!.vf).toBeCloseTo(-20)
  })

  it('tiro horizontal desde una altura', () => {
    const r = resolverCuerpo({
      ejes: ['x', 'y'],
      tramos: [{ t0: 0, ejes: { x: { x0: 0, v0: 15, a: 0 }, y: { x0: 45, v0: 0, a: -10, xf: 0 } } }],
    })
    expect(r.completo).toBe(true)
    expect(r.tramos[0].dt).toBeCloseTo(3)
    expect(r.tramos[0].ejes.x!.xf).toBeCloseTo(45)
  })

  it('si el tiempo sale linealmente de un eje, no elige raíces en el otro', () => {
    // x gives Δt = 1 or 3 is never needed: Δt = 40 / 10 = 4 comes from x first.
    const r = resolverCuerpo({
      ejes: ['x', 'y'],
      tramos: [{ t0: 0, ejes: { x: { x0: 0, xf: 40, v0: 10, a: 0 }, y: { x0: 0, v0: 20, a: -10 } } }],
    })
    expect(r.completo).toBe(true)
    expect(r.tramos[0].dt).toBeCloseTo(4)
    expect(r.tramos[0].ejes.y!.xf).toBeCloseTo(0)
    expect(r.pasos.some((p) => p.raices)).toBe(false)
  })

  it('altura máxima y caída en dos tramos', () => {
    const r = resolverCuerpo({
      ejes: ['x', 'y'],
      tramos: [
        { t0: 0, ejes: { x: { x0: 0, v0: 5, a: 0 }, y: { x0: 0, v0: 4.9, a: -G, vf: 0 } } },
        { ejes: { x: { a: 0 }, y: { a: -G, xf: 0 } } },
      ],
    })
    expect(r.completo).toBe(true)
    expect(r.tramos[0].dt).toBeCloseTo(0.5)
    expect(r.tramos[0].ejes.y!.xf).toBeCloseTo(1.225)
    expect(r.tramos[1].dt).toBeCloseTo(0.5)
    expect(r.tramos[1].ejes.x!.xf).toBeCloseTo(5)
  })
})

describe('diagnóstico', () => {
  it('lista lo que falta', () => {
    const r = resolverCuerpo({ ejes: ['x'], tramos: [tramo1D({ t0: 0, x0: 0, a: 2 })] })
    expect(r.completo).toBe(false)
    expect(r.faltan.map(nombre).sort()).toEqual(['0.dt', '0.tf', '0.x.dx', '0.x.v0', '0.x.vf', '0.x.xf'])
  })

  it('detecta datos contradictorios', () => {
    // With v0 = 0, a = 2 and Δt = 5, vf has to be 10.
    const r = resolverCuerpo({ ejes: ['x'], tramos: [tramo1D({ t0: 0, dt: 5, x0: 0, v0: 0, vf: 20, a: 2 })] })
    expect(r.completo).toBe(false)
    expect(r.problemas).toContainEqual(expect.objectContaining({ tipo: 'contradiccion', formula: 'vf_v0_a_dt' }))
  })

  it('tolera datos redondeados que sí son consistentes', () => {
    const r = resolverCuerpo({
      ejes: ['x'],
      tramos: [tramo1D({ t0: 0, dt: 3, x0: 0, v0: 1 / 3, vf: 1 / 3 + 6, a: 2 })],
    })
    expect(r.problemas).toEqual([])
  })

  it('detecta una continuidad rota', () => {
    // Segment 1 ends at x = 1 but segment 2 says it starts at 5. Which relation
    // reports it depends on propagation order (here x0 = 5 flows back first and
    // the sum xf = x0 + Δx of segment 1 is the one that breaks); what matters
    // is that it's reported.
    const r = resolverCuerpo({
      ejes: ['x'],
      tramos: [tramo1D({ t0: 0, dt: 1, x0: 0, v0: 1, a: 0 }), tramo1D({ x0: 5, dt: 1, a: 0 })],
    })
    expect(r.completo).toBe(false)
    expect(r.problemas).toContainEqual(expect.objectContaining({ tipo: 'contradiccion' }))
  })

  it('el redondeo de Δx no confunde el lanzamiento con la llegada', () => {
    // 0.1 + 0.2 ≠ 0.3 in floating point: Δx would be ~5e-17 and Δt ~3e-18.
    const r = resolverCuerpo({
      ejes: ['y'],
      tramos: [{ t0: 0, ejes: { y: { x0: 0.1 + 0.2, xf: 0.3, v0: 20, a: -10 } } }],
    })
    expect(r.completo).toBe(true)
    expect(r.tramos[0].dt).toBeCloseTo(4)
  })

  it('informa que no alcanza una altura', () => {
    const r = resolverCuerpo({
      ejes: ['y'],
      tramos: [{ t0: 0, ejes: { y: { x0: 0, v0: 10, a: -10, xf: 10 } } }],
    })
    expect(r.problemas).toEqual([{ tipo: 'sin-solucion', tramo: 0, eje: 'y', motivo: 'no-alcanza' }])
  })

  it('informa una duración negativa dada como dato', () => {
    const r = resolverCuerpo({ ejes: ['x'], tramos: [tramo1D({ t0: 5, tf: 2, x0: 0, v0: 1, a: 0 })] })
    expect(r.problemas).toContainEqual({ tipo: 'tiempo-negativo', tramo: 0 })
  })
})

describe('movimiento', () => {
  const r = resolverCuerpo({
    ejes: ['x'],
    tramos: [tramo1D({ t0: 0, dt: 5, x0: 0, v0: 0, a: 2 }), tramo1D({ dt: 10, a: 0 })],
  })
  const m = movimientoDe(r, ['x'])!

  it('evalúa cada tramo con su propio instante inicial', () => {
    expect(m.posicion('x', 2)).toBeCloseTo(4)
    expect(m.posicion('x', 5)).toBeCloseTo(25)
    expect(m.posicion('x', 7)).toBeCloseTo(45)
    expect(m.velocidad('x', 7)).toBeCloseTo(10)
    expect(m.aceleracion('x', 2)).toBe(2)
    expect(m.aceleracion('x', 7)).toBe(0)
  })

  it('fuera del intervalo se queda en los extremos', () => {
    expect(m.posicion('x', -3)).toBeCloseTo(0)
    expect(m.posicion('x', 100)).toBeCloseTo(125)
  })

  it('marca los cambios de tramo', () => {
    expect(m.t0).toBe(0)
    expect(m.tf).toBeCloseTo(15)
    expect(m.cambios).toEqual([5])
  })

  it('no hay movimiento si falta algo', () => {
    const incompleto = resolverCuerpo({ ejes: ['x'], tramos: [tramo1D({ x0: 0, a: 2 })] })
    expect(movimientoDe(incompleto, ['x'])).toBeNull()
  })
})
