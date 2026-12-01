import { describe, expect, it } from 'vitest'
import { raicesValidas, resolverBloque, type Despeje, type ValoresBloque } from './bloque'

/** Solves a block allowing quadratics and returns the new values by name. */
function resolver(conocidos: ValoresBloque, raiz?: number): Record<string, number> {
  const r = resolverBloque(conocidos, { permitirCuadratica: true, raiz })
  if (r.tipo !== 'despejes') throw new Error(`esperaba despejes, dio ${JSON.stringify(r)}`)
  return Object.fromEntries(r.despejes.map((d: Despeje) => [d.magnitud, d.valor]))
}

describe('resolverBloque: los diez casos de dos incógnitas', () => {
  // Reference motion: v0 = 4, a = 2, Δt = 3  →  vf = 10, Δx = 21.
  const completo = { dx: 21, v0: 4, vf: 10, a: 2, dt: 3 }
  const magnitudes = ['dx', 'v0', 'vf', 'a', 'dt'] as const

  for (let i = 0; i < magnitudes.length; i++) {
    for (let j = i + 1; j < magnitudes.length; j++) {
      const u1 = magnitudes[i]
      const u2 = magnitudes[j]
      it(`despeja ${u1} y ${u2}`, () => {
        const { [u1]: _a, [u2]: _b, ...conocidos } = completo
        const r = resolver(conocidos)
        expect(r[u1]).toBeCloseTo(completo[u1], 10)
        expect(r[u2]).toBeCloseTo(completo[u2], 10)
      })
    }
  }
})

describe('resolverBloque: casos particulares', () => {
  it('con a = 0 deduce vf de v0 aunque no haya más datos', () => {
    expect(resolver({ v0: 5, a: 0 })).toEqual({ vf: 5 })
  })

  it('MRU: Δt = Δx / v sin pasar por la cuadrática', () => {
    const r = resolverBloque({ dx: 100, v0: 20, a: 0 }, { permitirCuadratica: false })
    expect(r.tipo).toBe('despejes')
    expect(resolver({ dx: 100, v0: 20, a: 0 }).dt).toBeCloseTo(5)
  })

  it('deja la cuadrática para cuando se permita', () => {
    expect(resolverBloque({ dx: 100, v0: 0, a: 2 }, { permitirCuadratica: false })).toEqual({ tipo: 'nada' })
    const r = resolver({ dx: 100, v0: 0, a: 2 })
    expect(r.dt).toBeCloseTo(10)
    expect(r.vf).toBeCloseTo(20)
  })

  it('una sola incógnita prefiere un despeje lineal', () => {
    const r = resolverBloque({ dx: 21, v0: 4, vf: 10, a: 2 }, { permitirCuadratica: false })
    expect(r.tipo).toBe('despejes')
    if (r.tipo === 'despejes') {
      expect(r.despejes).toHaveLength(1)
      expect(r.despejes[0].magnitud).toBe('dt')
      expect(r.despejes[0].valor).toBeCloseTo(3)
      expect(r.despejes[0].raices).toBeUndefined()
    }
  })

  it('lanzado hacia arriba y de vuelta a la misma altura: Δt es la llegada, no el lanzamiento', () => {
    const r = resolver({ dx: 0, v0: 20, a: -10 })
    expect(r.dt).toBeCloseTo(4)
    expect(r.vf).toBeCloseTo(-20)
  })

  it('dos pasos por la misma altura: elige la primera o la que se pida', () => {
    expect(resolver({ dx: 15, v0: 20, a: -10 }).dt).toBeCloseTo(1)
    expect(resolver({ dx: 15, v0: 20, a: -10 }, 1).dt).toBeCloseTo(3)
    // An index past the last root falls back to the last one.
    expect(resolver({ dx: 15, v0: 20, a: -10 }, 7).dt).toBeCloseTo(3)
  })

  it('justo en la altura máxima hay una sola raíz', () => {
    const r = resolverBloque({ dx: 20, v0: 20, a: -10 }, { permitirCuadratica: true })
    expect(r.tipo).toBe('despejes')
    if (r.tipo === 'despejes') {
      expect(r.despejes[0].raices).toHaveLength(1)
      expect(r.despejes[0].valor).toBeCloseTo(2)
    }
  })

  it('no alcanza una altura mayor que la máxima', () => {
    expect(resolverBloque({ dx: 25, v0: 20, a: -10 }, { permitirCuadratica: true })).toEqual({
      tipo: 'sin-solucion',
      motivo: 'no-alcanza',
    })
  })

  it('en MRU no alcanza un punto que queda detrás', () => {
    expect(resolverBloque({ dx: -10, v0: 5, a: 0 }, { permitirCuadratica: true })).toEqual({
      tipo: 'sin-solucion',
      motivo: 'no-alcanza',
    })
  })

  it('un cuerpo quieto no llega a ningún lado', () => {
    expect(resolverBloque({ dx: 10, v0: 0, a: 0 }, { permitirCuadratica: true })).toEqual({
      tipo: 'sin-solucion',
      motivo: 'no-alcanza',
    })
  })

  it('frenar hasta una velocidad mayor daría tiempo negativo', () => {
    expect(resolverBloque({ v0: 10, vf: 20, a: -2 }, { permitirCuadratica: true })).toEqual({
      tipo: 'sin-solucion',
      motivo: 'tiempo-negativo',
    })
  })

  it('a = 0 con velocidades distintas es incompatible', () => {
    expect(resolverBloque({ v0: 10, vf: 20, a: 0 }, { permitirCuadratica: true })).toEqual({
      tipo: 'sin-solucion',
      motivo: 'incompatible',
    })
  })
})

describe('raicesValidas', () => {
  it('ordena y descarta las negativas', () => {
    // (t − 1)(t − 3) = t² − 4t + 3
    expect(raicesValidas(1, -4, 3)).toEqual([1, 3])
    // (t + 1)(t − 2) = t² − t − 2
    expect(raicesValidas(1, -1, -2)).toEqual([2])
  })

  it('descarta t = 0 si hay una raíz positiva', () => {
    expect(raicesValidas(-5, 20, 0)).toEqual([4])
  })

  it('es estable con coeficientes muy dispares', () => {
    // Roots 1e-8 and 1e8: the small one is lost to cancellation with the textbook formula.
    const [chica, grande] = raicesValidas(1, -(1e8 + 1e-8), 1)
    expect(chica / 1e-8).toBeCloseTo(1, 10)
    expect(grande / 1e8).toBeCloseTo(1, 10)
  })
})
