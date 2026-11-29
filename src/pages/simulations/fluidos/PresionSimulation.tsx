import { useRef, useState } from 'react'
import { InlineMath } from 'react-katex'
import FunctionChart from '../../../components/FunctionChart'
import PasosFormula from '../../../components/PasosFormula'
import type { RangoSlider } from '../../../components/controles/EditorRango'
import EditorValor, { type OpcionPreset } from '../../../components/controles/EditorValor'
import SliderConfigurable from '../../../components/controles/SliderConfigurable'
import UnitSelect from '../../../components/controles/UnitSelect'
import Arrastrable from '../../../components/escena/Arrastrable'
import { colorDeFluido, fluidoConDensidad } from '../../../components/escena/coloresFluidos'
import { useEscena, type Marco } from '../../../components/escena/contexto'
import Escena, { EtiquetaMath } from '../../../components/escena/Escena'
import Lecturas, { type Lectura } from '../../../components/escena/Lecturas'
import LiquidoDibujo from '../../../components/escena/LiquidoDibujo'
import RecipienteDibujo from '../../../components/escena/RecipienteDibujo'
import { ENTORNO_TIERRA, FLUIDOS, GRAVEDADES, PRESIONES_ATMOSFERICAS } from '../../../lib/fluidos/entorno'
import { contiene, limitesDe, puntoMasCercanoEnBorde, type Punto } from '../../../lib/fluidos/geometria'
import { ordenarCapas, resolverHidrostatica, type Capa } from '../../../lib/fluidos/hidrostatica'
import {
  agregarVertice,
  esRecipienteValido,
  moverVerticeHacia,
  fondoDe,
  FORMAS_RECIPIENTE,
  nivelMaximo,
  quitarVertice,
  type Recipiente,
} from '../../../lib/fluidos/recipientes'
import { numeroLatex } from '../../../lib/formato'
import { useHistorial } from '../../../hooks/useHistorial'
import { fromSI, toSI, unitToLatex, type UnitKind } from '../../../lib/units'

type Parametro = 'g' | 'pAtm'

/** The part of the state that undo/redo covers. */
interface Modelo {
  formaId: string
  recipiente: Recipiente
  capas: Capa[]
  punto: Punto
  parametros: Record<Parametro, number>
}

interface DefParametro {
  nombre: string
  simbolo: string
  kind: UnitKind
  unidadSI: string
  limites: readonly [number, number]
  rango: RangoSlider
  presets: OpcionPreset[]
  etiquetaPresets: string
}

const PARAMETROS: Record<Parametro, DefParametro> = {
  g: {
    nombre: 'Gravedad',
    simbolo: 'g',
    kind: 'acceleration',
    unidadSI: '\\text{m/s}^2',
    limites: [0.1, 50],
    rango: { min: 0.5, max: 30, paso: 0.01 },
    presets: GRAVEDADES.map((p) => ({ id: p.id, etiqueta: `${p.nombre} (${p.valor} m/s²)`, valor: p.valor })),
    etiquetaPresets: 'Lugar',
  },
  pAtm: {
    nombre: 'Presión atmosférica',
    simbolo: 'P_{\\text{atm}}',
    kind: 'pressure',
    unidadSI: '\\text{Pa}',
    limites: [1, 200000],
    rango: { min: 100, max: 120000, paso: 100 },
    presets: PRESIONES_ATMOSFERICAS.map((p) => ({ id: p.id, etiqueta: `${p.nombre} (${p.valor} Pa)`, valor: p.valor })),
    etiquetaPresets: 'Lugar',
  },
}

const PRESETS_LIQUIDOS: OpcionPreset[] = FLUIDOS.map((f) => ({
  id: f.id,
  etiqueta: `${f.nombre} (${f.rho} kg/m³)`,
  valor: f.rho,
}))
const LIMITES_DENSIDAD = [100, 25000] as const
const RANGO_DENSIDAD: RangoSlider = { min: 500, max: 14000, paso: 10 }
/** Liquids offered, in order, when adding a layer. */
const SUGERENCIAS = ['aceite', 'glicerina', 'agua-de-mar', 'mercurio', 'agua']
const MAXIMO_CAPAS = 4

/** No layer gets thinner than this (m). */
const ESPESOR_MINIMO = 0.005

const CAJA = 'rounded-lg border border-neutral-200 p-5 dark:border-neutral-700'
const ROTULO = 'text-xs font-semibold tracking-wide text-neutral-500 uppercase dark:text-neutral-400'

/** Height the liquids can take up in the container, from its bottom to the lower rim. */
function alturaDisponible(recipiente: Recipiente): number {
  return nivelMaximo(recipiente) - fondoDe(recipiente)
}

/** Thins the top layers until everything fits in the container. */
function encajarCapas(capas: Capa[], recipiente: Recipiente): Capa[] {
  let exceso = capas.reduce((s, c) => s + c.espesor, 0) - alturaDisponible(recipiente)
  if (exceso <= 0) return capas
  const nuevos = new Map(capas.map((c) => [c.id, c.espesor]))
  for (const capa of ordenarCapas(capas).reverse()) {
    const quitar = Math.min(exceso, capa.espesor - ESPESOR_MINIMO)
    nuevos.set(capa.id, capa.espesor - quitar)
    exceso -= quitar
  }
  return capas.map((c) => ({ ...c, espesor: nuevos.get(c.id)! }))
}

/** Container bounds, with extra room on the left for the readouts. */
function contenidoDe(recipiente: Recipiente): Marco {
  const l = limitesDe(recipiente.paredes)
  const ancho = l.xMax - l.xMin
  return { xMin: l.xMin - 0.6 * ancho, xMax: l.xMax + 0.15 * ancho, yMin: l.yMin, yMax: l.yMax }
}

/** The measuring point, its depth below the free surface and the reference line at that level. */
function MarcaProfundidad({
  punto,
  nivel,
  recipiente,
  etiqueta,
  onMover,
}: {
  punto: Punto
  nivel: number
  recipiente: Recipiente
  etiqueta: string
  onMover: (p: Punto) => void
}) {
  const { ruta, px, py } = useEscena()
  const l = limitesDe(recipiente.paredes)
  return (
    <g>
      <path
        d={ruta([[l.xMin, nivel], [l.xMax, nivel]])}
        className="stroke-neutral-500/60 dark:stroke-neutral-400/60"
        strokeWidth={1}
        strokeDasharray="5 4"
      />
      <path
        d={ruta([punto, [punto[0], nivel]])}
        className="stroke-neutral-600 dark:stroke-neutral-300"
        strokeWidth={1.25}
        strokeDasharray="4 3"
      />
      <EtiquetaMath x={punto[0]} y={(punto[1] + nivel) / 2} math={etiqueta} ancla="izq" dx={8} fondo />
      <Arrastrable etiqueta="Punto de medición" posicion={punto} onMover={onMover}>
        {(arrastrando) => (
          <>
            <circle cx={px(punto[0])} cy={py(punto[1])} r={14} fill="transparent" />
            <circle
              cx={px(punto[0])}
              cy={py(punto[1])}
              r={arrastrando ? 7 : 6}
              className="fill-red-500 stroke-white dark:stroke-neutral-900"
              strokeWidth={2}
            />
          </>
        )}
      </Arrastrable>
    </g>
  )
}

export default function PresionSimulation() {
  // Everything Ctrl+Z / Ctrl+Y can undo and redo.
  const historial = useHistorial<Modelo>({
    formaId: 'rectangular',
    recipiente: { paredes: FORMAS_RECIPIENTE[0].paredes },
    capas: [{ id: 'capa-1', rho: 1000, espesor: 0.45 }],
    punto: [0.1, 0.15],
    parametros: { g: ENTORNO_TIERRA.g, pAtm: ENTORNO_TIERRA.pAtm },
  })
  const { formaId, recipiente, capas, punto, parametros } = historial.estado
  const actualizar = (cambios: Partial<Modelo>, clave: string | null) =>
    historial.registrar((m) => ({ ...m, ...cambios }), clave)
  const [editando, setEditando] = useState(false)
  /** Camera framing frozen while editing, so the view doesn't move under the dragged vertex. */
  const [marcoEdicion, setMarcoEdicion] = useState<Marco | null>(null)
  const siguienteCapa = useRef(2)
  const [rangos, setRangos] = useState<Record<string, RangoSlider>>({})
  const [unidades, setUnidades] = useState<Record<Parametro | 'longitud' | 'presion' | 'densidad', string>>({
    longitud: 'cm',
    presion: 'kPa',
    densidad: 'kg/m^3',
    g: 'm/s^2',
    pAtm: 'kPa',
  })
  const [tipoGrafico, setTipoGrafico] = useState<'manometrica' | 'absoluta'>('manometrica')

  const { g, pAtm } = parametros
  const estado = resolverHidrostatica({ recipiente, capas, entorno: { g, pAtm } })
  const { nivel, bandas } = estado
  const fondo = fondoDe(recipiente)
  const disponible = alturaDisponible(recipiente)
  const colores = bandas.map((b) => colorDeFluido(b.capa.rho, b.capa.id))
  const variasCapas = bandas.length > 1
  const simboloDensidad = (numero: number) => (variasCapas ? `\\rho_{${numero}}` : '\\rho')
  const simboloAltura = (numero: number) => (variasCapas ? `h_{${numero}}` : 'h')
  const nombreLiquido = (rho: number) => fluidoConDensidad(rho)?.nombre ?? 'Líquido propio'

  // The point can be anywhere in the fluid: in a liquid, or in trapped air.
  const piezasDelFluido = [estado.debajoDelNivel, ...estado.bolsas.flatMap((b) => b.aire)].filter((p) => p.length > 2)
  const sobreFluido = (p: Punto): Punto => {
    if (piezasDelFluido.some((pieza) => contiene(pieza, p))) return p
    let mejor = p
    let distancia = Infinity
    for (const pieza of piezasDelFluido) {
      const q = puntoMasCercanoEnBorde(pieza, p)
      const d = Math.hypot(q[0] - p[0], q[1] - p[1])
      if (d < distancia) {
        distancia = d
        mejor = q
      }
    }
    return mejor
  }
  const puntoEfectivo = sobreFluido(punto)
  const bolsaDelPunto = estado.bolsaEn(puntoEfectivo)
  const profundidad = Math.max(0, nivel - puntoEfectivo[1])
  const pAbs = estado.presion(puntoEfectivo) ?? estado.presionLiquido(Math.min(nivel, puntoEfectivo[1]))
  const pMan = pAbs - pAtm

  const conUnidad = (valorSI: number, kind: UnitKind, unidad: string) =>
    `${numeroLatex(fromSI(valorSI, unidad, kind))}\\ ${unitToLatex(unidad)}`
  const medida = (metros: number) => conUnidad(metros, 'length', unidades.longitud)
  const presion = (pascales: number) => conUnidad(pascales, 'pressure', unidades.presion)
  const setUnidad = (clave: keyof typeof unidades, unidad: string) => setUnidades({ ...unidades, [clave]: unidad })

  function cambiarParametro(clave: Parametro, valor: number) {
    actualizar({ parametros: { ...parametros, [clave]: valor } }, `parametro-${clave}`)
  }

  // --- Measuring point ------------------------------------------------------

  function cambiarProfundidad(h: number) {
    actualizar({ punto: [puntoEfectivo[0], nivel - Math.max(0, h)] }, 'punto')
  }

  /** Moves the point to the height where the liquid has this absolute pressure. */
  function cambiarPresionAbsoluta(objetivo: number) {
    let abajo = fondo
    let arriba = nivel
    for (let i = 0; i < 60; i++) {
      const medio = (abajo + arriba) / 2
      if (estado.presionLiquido(medio) > objetivo) abajo = medio
      else arriba = medio
    }
    actualizar({ punto: [puntoEfectivo[0], (abajo + arriba) / 2] }, 'punto')
  }

  // --- Layers ---------------------------------------------------------------

  function cambiarCapa(id: string, cambios: Partial<Capa>, clave: string | null) {
    actualizar({ capas: capas.map((c) => (c.id === id ? { ...c, ...cambios } : c)) }, clave)
  }

  /** Changes a layer's thickness; the layers above move with it. */
  function cambiarEspesor(id: string, espesor: number) {
    const otros = capas.filter((c) => c.id !== id).reduce((s, c) => s + c.espesor, 0)
    cambiarCapa(id, { espesor: Math.min(Math.max(espesor, ESPESOR_MINIMO), disponible - otros) }, `espesor-${id}`)
  }

  /** Drags the top of band `indice`; the layers above stay where they are. */
  function moverInterfaz(indice: number, y: number) {
    const banda = bandas[indice]
    const encima = bandas[indice + 1]
    const techo = encima ? encima.y1 - ESPESOR_MINIMO : nivelMaximo(recipiente)
    const altura = Math.min(Math.max(y, banda.y0 + ESPESOR_MINIMO), techo)
    actualizar(
      {
        capas: capas.map((c) => {
          if (c.id === banda.capa.id) return { ...c, espesor: altura - banda.y0 }
          if (encima && c.id === encima.capa.id) return { ...c, espesor: encima.y1 - altura }
          return c
        }),
      },
      `interfaz-${indice}`,
    )
  }

  const libre = disponible - capas.reduce((s, c) => s + c.espesor, 0)
  const puedeAgregar = capas.length < MAXIMO_CAPAS && libre >= ESPESOR_MINIMO

  function agregarCapa() {
    if (!puedeAgregar) return
    const usadas = new Set(capas.map((c) => fluidoConDensidad(c.rho)?.id))
    const sugerido = FLUIDOS.find((f) => f.id === SUGERENCIAS.find((id) => !usadas.has(id)))
    const nueva = { id: `capa-${siguienteCapa.current++}`, rho: sugerido?.rho ?? 800, espesor: Math.min(0.1, libre) }
    actualizar({ capas: [...capas, nueva] }, null)
  }

  // --- Container ------------------------------------------------------------

  function aplicarRecipiente(nuevo: Recipiente, clave: string | null, id = 'personalizada') {
    if (!esRecipienteValido(nuevo)) return
    actualizar({ recipiente: nuevo, formaId: id, capas: encajarCapas(capas, nuevo) }, clave)
  }

  function elegirForma(id: string) {
    const forma = FORMAS_RECIPIENTE.find((f) => f.id === id)
    if (!forma) return
    const nuevo = { paredes: forma.paredes }
    aplicarRecipiente(nuevo, null, id)
    if (editando) setMarcoEdicion(contenidoDe(nuevo))
  }

  function moverVertice(indice: number, p: Punto) {
    aplicarRecipiente(moverVerticeHacia(recipiente, indice, p), `vertice-${indice}`)
  }

  function alternarEdicion() {
    setMarcoEdicion(editando ? null : contenidoDe(recipiente))
    setEditando(!editando)
  }

  // --- Readouts -------------------------------------------------------------

  const pieDensidad = (
    <p className="text-xs text-neutral-500 dark:text-neutral-400">
      Los líquidos se acomodan solos: el más denso queda abajo.
    </p>
  )

  const lecturas: Lectura[] = [
    {
      id: 'h',
      nombre: 'Profundidad',
      math: `h = ${medida(profundidad)}`,
      editor: (
        <EditorValor
          nombre="Profundidad"
          simbolo="h"
          valor={profundidad}
          kind="length"
          unidad={unidades.longitud}
          onUnidad={(u) => setUnidad('longitud', u)}
          onCambiar={cambiarProfundidad}
        />
      ),
    },
    {
      id: 'pMan',
      nombre: 'Presión manométrica',
      math: `P_{\\text{man}} = ${presion(pMan)}`,
      editor: (
        <EditorValor
          nombre="Presión manométrica"
          simbolo="P_{\text{man}}"
          valor={pMan}
          kind="pressure"
          unidad={unidades.presion}
          onUnidad={(u) => setUnidad('presion', u)}
          onCambiar={(p) => cambiarPresionAbsoluta(p + pAtm)}
        />
      ),
    },
    {
      id: 'pAbs',
      nombre: 'Presión absoluta',
      math: `P_{\\text{abs}} = ${presion(pAbs)}`,
      editor: (
        <EditorValor
          nombre="Presión absoluta"
          simbolo="P_{\text{abs}}"
          valor={pAbs}
          kind="pressure"
          unidad={unidades.presion}
          onUnidad={(u) => setUnidad('presion', u)}
          onCambiar={cambiarPresionAbsoluta}
        />
      ),
    },
    ...[...bandas].reverse().map((banda, i) => ({
      id: `rho-${banda.capa.id}`,
      nombre: `Densidad (${nombreLiquido(banda.capa.rho).toLowerCase()})`,
      separador: i === 0,
      muestra: colores[banda.numero - 1].muestra,
      math: `${simboloDensidad(banda.numero)} = ${conUnidad(banda.capa.rho, 'density', unidades.densidad)}`,
      editor: (
        <EditorValor
          nombre="Densidad"
          simbolo={simboloDensidad(banda.numero)}
          valor={banda.capa.rho}
          kind="density"
          unidad={unidades.densidad}
          onUnidad={(u) => setUnidad('densidad', u)}
          onCambiar={(rho) => cambiarCapa(banda.capa.id, { rho }, `rho-${banda.capa.id}`)}
          presets={PRESETS_LIQUIDOS}
          etiquetaPresets="Líquido"
          pie={variasCapas ? pieDensidad : undefined}
        />
      ),
    })),
    ...(['g', 'pAtm'] as const).map((clave) => {
      const def = PARAMETROS[clave]
      return {
        id: clave,
        nombre: def.nombre,
        math: `${def.simbolo} = ${conUnidad(parametros[clave], def.kind, unidades[clave])}`,
        editor: (
          <EditorValor
            nombre={def.nombre}
            simbolo={def.simbolo}
            valor={parametros[clave]}
            kind={def.kind}
            unidad={unidades[clave]}
            onUnidad={(u) => setUnidad(clave, u)}
            onCambiar={(v) => cambiarParametro(clave, v)}
            presets={def.presets}
            etiquetaPresets={def.etiquetaPresets}
          />
        ),
      }
    }),
  ]

  // --- Side panel -----------------------------------------------------------

  const rangoEspesor: RangoSlider = { min: ESPESOR_MINIMO, max: disponible, paso: 0.005 }

  const panel = (
    <div className="space-y-4">
      <div className="space-y-2">
        <label className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Forma</span>
          <select
            value={formaId}
            onChange={(e) => elegirForma(e.target.value)}
            className="min-w-0 flex-1 rounded-md border border-neutral-300 bg-white px-2 py-2 text-sm text-neutral-700 dark:border-neutral-600 dark:bg-neutral-900 dark:text-neutral-300"
          >
            {FORMAS_RECIPIENTE.map((f) => (
              <option key={f.id} value={f.id}>
                {f.nombre}
              </option>
            ))}
            {formaId === 'personalizada' && (
              <option value="personalizada" disabled>
                Personalizada
              </option>
            )}
          </select>
        </label>
        <button
          type="button"
          aria-pressed={editando}
          onClick={alternarEdicion}
          className={`w-full rounded-md border px-3 py-1.5 text-sm transition ${
            editando
              ? 'border-sky-600 bg-sky-600 text-white'
              : 'border-neutral-300 text-neutral-700 hover:border-sky-400 hover:text-sky-600 dark:border-neutral-600 dark:text-neutral-300 dark:hover:border-sky-500 dark:hover:text-sky-400'
          }`}
        >
          {editando ? 'Terminar de editar' : 'Editar la forma'}
        </button>
        {editando && (
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Arrastrá los vértices. Doble clic en una pared agrega un vértice; doble clic en un vértice lo quita.
          </p>
        )}
      </div>

      <div>
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Líquidos</p>
          <UnitSelect
            kind="length"
            value={unidades.longitud}
            onChange={(u) => setUnidad('longitud', u)}
            ariaLabel="Unidad de longitud"
          />
        </div>
        <div className="mt-2 space-y-3">
          {[...bandas].reverse().map((banda) => (
            <div key={banda.capa.id}>
              <div className="flex items-center justify-between gap-2 text-sm text-neutral-700 dark:text-neutral-300">
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-sm ${colores[banda.numero - 1].muestra}`} aria-hidden />
                  {/* Looks like a label; clicking it picks another liquid. */}
                  <select
                    value={fluidoConDensidad(banda.capa.rho)?.id ?? ''}
                    onChange={(e) => {
                      const fluido = FLUIDOS.find((f) => f.id === e.target.value)
                      if (fluido) cambiarCapa(banda.capa.id, { rho: fluido.rho }, null)
                    }}
                    aria-label="Líquido"
                    title="Cambiar el líquido"
                    className="min-w-0 cursor-pointer rounded border-none bg-transparent py-0.5 pr-1 text-sm text-neutral-700 hover:text-sky-600 dark:text-neutral-300 dark:hover:text-sky-400"
                  >
                    {!fluidoConDensidad(banda.capa.rho) && (
                      <option value="" disabled>
                        Líquido propio
                      </option>
                    )}
                    {FLUIDOS.map((f) => (
                      <option key={f.id} value={f.id} className="text-neutral-700">
                        {f.nombre}
                      </option>
                    ))}
                  </select>
                </span>
                {capas.length > 1 && (
                  <button
                    type="button"
                    onClick={() => actualizar({ capas: capas.filter((c) => c.id !== banda.capa.id) }, null)}
                    aria-label={`Quitar ${nombreLiquido(banda.capa.rho).toLowerCase()}`}
                    title="Quitar este líquido"
                    className="rounded px-1 text-neutral-400 transition hover:text-red-600 dark:text-neutral-500 dark:hover:text-red-400"
                  >
                    ×
                  </button>
                )}
              </div>
              <SliderConfigurable
                etiqueta={
                  <>
                    Espesor (<InlineMath math={variasCapas ? `e_{${banda.numero}}` : 'e'} />)
                  </>
                }
                nombre={`Espesor de ${nombreLiquido(banda.capa.rho).toLowerCase()}`}
                valor={banda.capa.espesor}
                rango={rangos[`espesor-${banda.capa.id}`] ?? rangoEspesor}
                rangoPorDefecto={rangoEspesor}
                limites={[ESPESOR_MINIMO, disponible]}
                kind="length"
                unidad={unidades.longitud}
                onRango={(r) => setRangos({ ...rangos, [`espesor-${banda.capa.id}`]: r })}
                onCambiar={(v) => cambiarEspesor(banda.capa.id, v)}
              />
            </div>
          ))}
          <button
            type="button"
            onClick={agregarCapa}
            disabled={!puedeAgregar}
            className="w-full rounded-md border border-dashed border-neutral-300 px-3 py-1.5 text-sm text-neutral-600 transition hover:border-sky-400 hover:text-sky-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-neutral-600 dark:text-neutral-400 dark:hover:border-sky-500 dark:hover:text-sky-400"
          >
            + Agregar líquido
          </button>
        </div>
      </div>
    </div>
  )

  // --- Chart and derivation -------------------------------------------------

  const longitudGrafico = unidades.longitud
  const unidadGrafico = unidades.presion
  const base = tipoGrafico === 'absoluta' ? 0 : pAtm
  const presionEn = (hMostrada: number) =>
    fromSI(
      estado.presionLiquido(nivel - toSI(hMostrada, longitudGrafico, 'length')) - base,
      unidadGrafico,
      'pressure',
    )
  const hMostrada = fromSI(profundidad, longitudGrafico, 'length')
  const simboloGrafico = tipoGrafico === 'absoluta' ? 'P_{\\text{abs}}' : 'P_{\\text{man}}'

  // Substitutions show the values as entered (6 significant figures), not the rounded readouts.
  const enSI = (v: number, unidad: string) => `${numeroLatex(v, 6)}\\,${unidad}`
  /** ρ₁·g·h₁ + ρ₂·g·h₂ + … for the liquid above height y, top layer first. */
  const terminos = (y: number) => {
    const columna = estado.columnaSobre(y).reverse()
    return {
      simbolico: columna.map(({ banda }) => `${simboloDensidad(banda.numero)} \\cdot g \\cdot ${simboloAltura(banda.numero)}`),
      valores: columna.map(
        ({ banda, altura }) =>
          `${enSI(banda.capa.rho, '\\text{kg/m}^3')} \\cdot ${enSI(g, '\\text{m/s}^2')} \\cdot ${enSI(altura, '\\text{m}')}`,
      ),
    }
  }
  const sumar = (partes: string[]) => (partes.length > 0 ? partes.join(' + ') : '0')
  const alturaDeCalculo = bolsaDelPunto ? bolsaDelPunto.interfaz : Math.min(nivel, puntoEfectivo[1])
  const { simbolico, valores } = terminos(alturaDeCalculo)

  return (
    <div className="space-y-6">
      <div className={CAJA}>
        <h2 className={ROTULO}>Recipiente</h2>
        <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
          Arrastrá el punto rojo para medir la presión · arrastrá la superficie del líquido para cambiar su nivel · tocá
          un valor para editarlo
        </p>
        <div className="mt-3">
          <Escena
            contenido={marcoEdicion ?? contenidoDe(recipiente)}
            proporcionMinima={0.7}
            ariaLabel={`Recipiente con líquido; presión manométrica de ${Math.round(pMan)} Pa en el punto`}
            panel={panel}
            superpuesto={<Lecturas lecturas={lecturas} />}
            ayuda="Al arrastrar: Shift mueve en un solo eje, Ctrl ajusta a la grilla y Alt mueve con precisión · Ctrl+Z deshace y Ctrl+Y rehace"
          >
            <LiquidoDibujo
              interior={recipiente.paredes}
              estado={estado}
              colores={colores}
              onMoverInterfaz={editando ? undefined : moverInterfaz}
            />
            <RecipienteDibujo
              recipiente={recipiente}
              editando={editando}
              onMoverVertice={moverVertice}
              onAgregarVertice={(segmento, p) => aplicarRecipiente(agregarVertice(recipiente, segmento, p), null)}
              onQuitarVertice={(i) => aplicarRecipiente(quitarVertice(recipiente, i), null)}
            />
            <MarcaProfundidad
              punto={puntoEfectivo}
              nivel={nivel}
              recipiente={recipiente}
              etiqueta={`h = ${medida(profundidad)}`}
              onMover={(p) => actualizar({ punto: sobreFluido(p) }, 'punto')}
            />
          </Escena>
        </div>

        <div className="mt-5 border-t border-neutral-200 pt-5 dark:border-neutral-700">
          <div className="grid gap-6 lg:grid-cols-3">
            {[...bandas].reverse().map((banda) => (
              <SliderConfigurable
                key={banda.capa.id}
                etiqueta={
                  <span className="inline-flex items-center gap-1.5">
                    <span className={`h-2.5 w-2.5 rounded-sm ${colores[banda.numero - 1].muestra}`} aria-hidden />
                    Densidad (<InlineMath math={simboloDensidad(banda.numero)} />)
                  </span>
                }
                nombre={`Densidad de ${nombreLiquido(banda.capa.rho).toLowerCase()}`}
                valor={banda.capa.rho}
                rango={rangos[`rho-${banda.capa.id}`] ?? RANGO_DENSIDAD}
                rangoPorDefecto={RANGO_DENSIDAD}
                limites={LIMITES_DENSIDAD}
                kind="density"
                unidad={unidades.densidad}
                onRango={(r) => setRangos({ ...rangos, [`rho-${banda.capa.id}`]: r })}
                onCambiar={(rho) => cambiarCapa(banda.capa.id, { rho }, `rho-${banda.capa.id}`)}
                conCampo={false}
              />
            ))}
            {(['g', 'pAtm'] as const).map((clave) => {
              const def = PARAMETROS[clave]
              return (
                <SliderConfigurable
                  key={clave}
                  etiqueta={
                    <>
                      {def.nombre} (<InlineMath math={def.simbolo} />)
                    </>
                  }
                  nombre={def.nombre}
                  valor={parametros[clave]}
                  rango={rangos[clave] ?? def.rango}
                  rangoPorDefecto={def.rango}
                  limites={def.limites}
                  kind={def.kind}
                  unidad={unidades[clave]}
                  onRango={(r) => setRangos({ ...rangos, [clave]: r })}
                  onCambiar={(v) => cambiarParametro(clave, v)}
                  conCampo={false}
                />
              )
            })}
          </div>
        </div>
      </div>

      <div className={CAJA}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className={ROTULO}>Gráfico</h2>
            <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
              Presión {tipoGrafico === 'absoluta' ? 'absoluta' : 'manométrica'} en el líquido en función de la
              profundidad
            </p>
          </div>
          <div className="inline-flex rounded-md border border-neutral-300 p-0.5 dark:border-neutral-600">
            {(['manometrica', 'absoluta'] as const).map((tipo) => (
              <button
                key={tipo}
                type="button"
                aria-pressed={tipoGrafico === tipo}
                onClick={() => setTipoGrafico(tipo)}
                className={`rounded px-3 py-1 text-sm transition ${
                  tipoGrafico === tipo
                    ? 'bg-sky-600 text-white'
                    : 'text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800'
                }`}
              >
                {tipo === 'absoluta' ? 'Absoluta' : 'Manométrica'}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-3">
          <FunctionChart
            fn={presionEn}
            domain={[0, fromSI(nivel - fondo, longitudGrafico, 'length')]}
            markers={[
              {
                t: hMostrada,
                x: fromSI(tipoGrafico === 'absoluta' ? pAbs : pMan, unidadGrafico, 'pressure'),
              },
            ]}
            color="red"
            xLabel={`h\\ (${unitToLatex(longitudGrafico)})`}
            yLabel={`${simboloGrafico}\\ (${unitToLatex(unidadGrafico)})`}
            valueLabel={tipoGrafico === 'absoluta' ? 'Presión absoluta' : 'Presión manométrica'}
            valueUnit={unidadGrafico}
          />
        </div>
      </div>

      <div className={CAJA}>
        <h2 className={ROTULO}>Cálculo</h2>
        {bolsaDelPunto ? (
          <div className="mt-3 grid gap-6 md:grid-cols-2">
            <div>
              <p className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
                Presión del aire atrapado (<InlineMath math="P_{\text{aire}}" />)
              </p>
              <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                Es la del líquido en la superficie del bolsón, a{' '}
                <InlineMath math={medida(nivel - bolsaDelPunto.interfaz)} /> de profundidad.
              </p>
              <PasosFormula
                formula={`P_{\\text{aire}} = P_{\\text{atm}} + ${sumar(simbolico)}`}
                reemplazo={`P_{\\text{aire}} = ${enSI(pAtm, '\\text{Pa}')} + ${sumar(valores)}`}
                resultado={`P_{\\text{aire}} = ${presion(bolsaDelPunto.presion)}`}
              />
            </div>
            <div>
              <p className="text-sm font-medium text-neutral-700 dark:text-neutral-300">Ley de Boyle</p>
              <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                El aire quedó encerrado a <InlineMath math="P_{\text{atm}}" /> y se comprime a temperatura
                constante. <InlineMath math="A" /> es el área del bolsón en la sección.
              </p>
              <PasosFormula
                formula="P_{\text{aire}} \cdot A = P_{\text{atm}} \cdot A_0"
                reemplazo={`${enSI(bolsaDelPunto.presion, '\\text{Pa}')} \\cdot ${enSI(bolsaDelPunto.areaAire, '\\text{m}^2')} = ${enSI(pAtm, '\\text{Pa}')} \\cdot ${enSI(bolsaDelPunto.areaInicial, '\\text{m}^2')}`}
                resultado={`\\dfrac{A}{A_0} = ${numeroLatex((100 * bolsaDelPunto.areaAire) / bolsaDelPunto.areaInicial)}\\,\\%`}
              />
            </div>
          </div>
        ) : (
          <div className="mt-3 grid gap-6 md:grid-cols-2">
            <div>
              <p className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
                Presión manométrica (<InlineMath math="P_{\text{man}}" />)
              </p>
              <PasosFormula
                formula={`P_{\\text{man}} = ${sumar(simbolico)}`}
                reemplazo={`P_{\\text{man}} = ${sumar(valores)}`}
                resultado={`P_{\\text{man}} = ${presion(pMan)}`}
              />
            </div>
            <div>
              <p className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
                Presión absoluta (<InlineMath math="P_{\text{abs}}" />)
              </p>
              <PasosFormula
                formula={`P_{\\text{abs}} = P_{\\text{atm}} + ${sumar(simbolico)}`}
                reemplazo={`P_{\\text{abs}} = ${enSI(pAtm, '\\text{Pa}')} + ${sumar(valores)}`}
                resultado={`P_{\\text{abs}} = ${presion(pAbs)}`}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
