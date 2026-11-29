import { useEffect, useRef, useState, type ReactNode } from 'react'
import { InlineMath } from 'react-katex'
import PasosFormula from '../../../components/PasosFormula'
import type { RangoSlider } from '../../../components/controles/EditorRango'
import EditorValor, { type OpcionPreset } from '../../../components/controles/EditorValor'
import NumberField from '../../../components/controles/NumberField'
import SliderConfigurable from '../../../components/controles/SliderConfigurable'
import UnitSelect from '../../../components/controles/UnitSelect'
import Arrastrable from '../../../components/escena/Arrastrable'
import { colorDeFluido, fluidoConDensidad } from '../../../components/escena/coloresFluidos'
import { useEscena, type Marco } from '../../../components/escena/contexto'
import Escena, { EtiquetaMath } from '../../../components/escena/Escena'
import Lecturas, { type Lectura } from '../../../components/escena/Lecturas'
import VasosDibujo, { type BordeBase, type BordeTubo, type Seleccion } from '../../../components/escena/VasosDibujo'
import { useHistorial } from '../../../hooks/useHistorial'
import { ENTORNO_TIERRA, FLUIDOS, GRAVEDADES, PRESIONES_ATMOSFERICAS } from '../../../lib/fluidos/entorno'
import {
  contiene,
  limitesDe,
  puntoMasCercanoEnBorde,
  tramosHorizontales,
  type Punto,
} from '../../../lib/fluidos/geometria'
import {
  acercarSistema,
  construirSistema,
  FORMAS_TUBO,
  ordenarTubos,
  regionDeTubo,
  semiAnchoMaximo,
  SEPARACION_MINIMA,
  type Base,
  type FormaTubo,
  type Tubo,
} from '../../../lib/fluidos/tubos'
import {
  areaParaNivel,
  ordenarCapasTubo,
  resolverVasos,
  type CapaTubo,
  type Columna,
  type EscenarioVasos,
} from '../../../lib/fluidos/vasos'
import { numeroLatex } from '../../../lib/formato'
import { fromSI, toSI, unitToLatex, type UnitKind } from '../../../lib/units'

type Parametro = 'g' | 'pAtm'

interface DefParametro {
  nombre: string
  simbolo: string
  kind: UnitKind
  limites: readonly [number, number]
  rango: RangoSlider
  presets: OpcionPreset[]
}

const PARAMETROS: Record<Parametro, DefParametro> = {
  g: {
    nombre: 'Gravedad',
    simbolo: 'g',
    kind: 'acceleration',
    limites: [0.1, 50],
    rango: { min: 0.5, max: 30, paso: 0.01 },
    presets: GRAVEDADES.map((p) => ({ id: p.id, etiqueta: `${p.nombre} (${p.valor} m/s²)`, valor: p.valor })),
  },
  pAtm: {
    nombre: 'Presión atmosférica',
    simbolo: 'P_{\\text{atm}}',
    kind: 'pressure',
    limites: [1, 200000],
    rango: { min: 100, max: 120000, paso: 100 },
    presets: PRESIONES_ATMOSFERICAS.map((p) => ({ id: p.id, etiqueta: `${p.nombre} (${p.valor} Pa)`, valor: p.valor })),
  },
}

/**
 * The scene is a cross-section of constant depth: amounts of liquid are shown
 * as volumes, area × this depth.
 */
const PROFUNDIDAD = 0.05
const ESPESOR_MINIMO = 0.002
const MAXIMO_TUBOS = 6
const MINIMO_TUBOS = 2
/** Gap left between a new tube and the last one (m). */
const SEPARACION_NUEVO = 0.06

/** The part of the state that undo/redo covers. */
interface Modelo {
  base: Base
  tubos: Tubo[]
  rhoBase: number
  areaBase: number
  capas: Record<string, CapaTubo[]>
  punto: Punto
  parametros: Record<Parametro, number>
}

function modeloInicial(): Modelo {
  const base: Base = { x: -0.05, y: 0, ancho: 0.56, alto: 0.05 }
  const tubos: Tubo[] = [
    { id: 'tubo-1', forma: 'bulbos', ancho: 0.035, alto: 0.5, x: 0.06 },
    { id: 'tubo-2', forma: 'zigzag', ancho: 0.035, alto: 0.5, x: 0.285 },
    { id: 'tubo-3', forma: 'recto', ancho: 0.1, alto: 0.5, x: 0.505 },
  ]
  const escenario: EscenarioVasos = {
    sistema: construirSistema(base, tubos),
    rhoBase: 1000,
    areaBase: 0,
    capas: {},
    entorno: ENTORNO_TIERRA,
  }
  return {
    base,
    tubos,
    rhoBase: 1000,
    areaBase: areaParaNivel(escenario, 0, 0.3),
    capas: {},
    punto: [0.01, 0.15],
    parametros: { g: ENTORNO_TIERRA.g, pAtm: ENTORNO_TIERRA.pAtm },
  }
}

const CAJA = 'rounded-lg border border-neutral-200 p-5 dark:border-neutral-700'
const ROTULO = 'text-xs font-semibold tracking-wide text-neutral-500 uppercase dark:text-neutral-400'
const SEPARADOR = 'border-t border-neutral-200 dark:border-neutral-700'

/** Selector that looks like a label (liquids, tube shapes). */
function SelectorDiscreto({
  valor,
  opciones,
  onCambiar,
  etiqueta,
  vacio,
}: {
  valor: string
  opciones: { id: string; nombre: string }[]
  onCambiar: (id: string) => void
  etiqueta: string
  /** Shown (disabled) when the value matches no option. */
  vacio?: string
}) {
  const coincide = opciones.some((o) => o.id === valor)
  return (
    <select
      value={coincide ? valor : ''}
      onChange={(e) => onCambiar(e.target.value)}
      aria-label={etiqueta}
      title={etiqueta}
      className="min-w-0 cursor-pointer rounded border-none bg-transparent py-0.5 pr-1 text-sm text-neutral-700 hover:text-sky-600 dark:text-neutral-300 dark:hover:text-sky-400"
    >
      {!coincide && (
        <option value="" disabled>
          {vacio}
        </option>
      )}
      {opciones.map((o) => (
        <option key={o.id} value={o.id} className="text-neutral-700">
          {o.nombre}
        </option>
      ))}
    </select>
  )
}

/** "Label: control" row of the side panel. */
function Fila({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="shrink-0 text-sm text-neutral-700 dark:text-neutral-300">{etiqueta}:</span>
      <div className="flex min-w-0 items-center justify-end gap-1.5">{children}</div>
    </div>
  )
}

/** Value + unit in one row (density, amounts…), in SI underneath. */
function CampoConUnidad({
  valor,
  kind,
  unidad,
  onUnidad,
  onCambiar,
  nombre,
}: {
  valor: number
  kind: UnitKind
  unidad: string
  onUnidad: (unidad: string) => void
  onCambiar: (valorSI: number) => void
  nombre: string
}) {
  return (
    <>
      <div className="w-24">
        <NumberField
          value={fromSI(valor, unidad, kind)}
          onChange={(v) => onCambiar(toSI(v, unidad, kind))}
          ariaLabel={`${nombre} en ${unidad}`}
        />
      </div>
      <UnitSelect kind={kind} value={unidad} onChange={onUnidad} ariaLabel={`Unidad de ${nombre.toLowerCase()}`} />
    </>
  )
}

/** The measuring point and the isobar through it, with the pressure in every tube at that height. */
function Isobara({
  punto,
  etiquetas,
  xMin,
  xMax,
  onMover,
}: {
  punto: Punto
  etiquetas: { x: number; math: string }[]
  xMin: number
  xMax: number
  onMover: (p: Punto) => void
}) {
  const { ruta, px, py } = useEscena()
  return (
    <g>
      <path
        d={ruta([[xMin, punto[1]], [xMax, punto[1]]])}
        className="pointer-events-none stroke-red-500/70"
        strokeWidth={1.25}
        strokeDasharray="5 4"
      />
      {etiquetas.map(({ x, math }) => (
        <EtiquetaMath key={x} x={x} y={punto[1]} math={math} ancla="izq" dx={6} dy={10} fondo />
      ))}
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

export default function VasosComunicantesSimulation() {
  const historial = useHistorial<Modelo>(modeloInicial())
  const { base, tubos, rhoBase, areaBase, capas, punto, parametros } = historial.estado
  const actualizar = (cambios: Partial<Modelo>, clave: string | null) =>
    historial.registrar((m) => ({ ...m, ...cambios }), clave)
  const siguienteId = useRef(100)
  const nuevoId = (prefijo: string) => `${prefijo}-${siguienteId.current++}`

  const [seleccion, setSeleccion] = useState<Seleccion>(null)
  /** Camera framing held still while some geometry is being dragged. */
  const [marcoCongelado, setMarcoCongelado] = useState<Marco | null>(null)
  /** Base and tubes as they were when a handle was grabbed (resizes are measured from it). */
  const geometriaAlAgarrar = useRef<{ base: Base; tubos: Tubo[] } | null>(null)
  const [rangos, setRangos] = useState<Record<string, RangoSlider>>({})
  const [unidades, setUnidades] = useState<
    Record<Parametro | 'longitud' | 'presion' | 'volumen' | 'densidad', string>
  >({
    longitud: 'cm',
    presion: 'kPa',
    volumen: 'cm^3',
    densidad: 'kg/m^3',
    g: 'm/s^2',
    pAtm: 'kPa',
  })
  const setUnidad = (clave: keyof typeof unidades, unidad: string) => setUnidades({ ...unidades, [clave]: unidad })

  // Escape deselects.
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSeleccion(null)
    }
    window.addEventListener('keydown', alTeclear)
    return () => window.removeEventListener('keydown', alTeclear)
  }, [])

  const { g, pAtm } = parametros
  const sistema = construirSistema(base, tubos)
  const escenarioCon = (cambios: Partial<EscenarioVasos> = {}): EscenarioVasos => ({
    sistema,
    rhoBase,
    areaBase,
    capas,
    entorno: { g, pAtm },
    ...cambios,
  })
  const estado = resolverVasos(escenarioCon())
  const geo = sistema.base

  const colorBase = colorDeFluido(rhoBase, 'base')
  const colorDeCapa = (id: string, rho: number) => colorDeFluido(rho, id)
  const nombreLiquido = (rho: number) => fluidoConDensidad(rho)?.nombre ?? 'Líquido propio'
  const rhoMaximaVertida = Math.max(0, ...Object.values(capas).flat().map((c) => c.rho))
  const liquidosMasLivianos = FLUIDOS.filter((f) => f.rho < rhoBase)
  const tubosOrdenados = ordenarTubos(tubos)
  const numeroDeTubo = (id: string) => tubosOrdenados.findIndex((t) => t.id === id) + 1

  // --- Measuring point --------------------------------------------------------

  const rectanguloBase: Punto[] = [
    [geo.xMin, geo.yMin],
    [geo.xMax, geo.yMin],
    [geo.xMax, geo.techo],
    [geo.xMin, geo.techo],
  ]
  const regionesLiquidas = [
    rectanguloBase,
    ...estado.columnas.map((c) => regionDeTubo(c.tubo, geo.techo, c.tope)),
  ].filter((r) => r.length > 2)
  const sobreLiquido = (p: Punto): Punto => {
    if (regionesLiquidas.some((r) => contiene(r, p))) return p
    let mejor = p
    let distancia = Infinity
    for (const region of regionesLiquidas) {
      const q = puntoMasCercanoEnBorde(region, p)
      const d = Math.hypot(q[0] - p[0], q[1] - p[1])
      if (d < distancia) {
        distancia = d
        mejor = q
      }
    }
    return mejor
  }
  const puntoEfectivo = sobreLiquido(punto)
  const pAbs = estado.presion(puntoEfectivo) ?? pAtm
  const pMan = pAbs - pAtm

  const conUnidad = (valorSI: number, kind: UnitKind, unidad: string) =>
    `${numeroLatex(fromSI(valorSI, unidad, kind))}\\ ${unitToLatex(unidad)}`
  const presion = (pascales: number) => conUnidad(pascales, 'pressure', unidades.presion)

  // Pressure in every tube at the point's height (where there's liquid at that height).
  const y = puntoEfectivo[1]
  const etiquetasIsobara =
    y <= geo.techo
      ? [{ x: geo.xMax, math: `P_{\\text{man}} = ${presion(pMan)}` }]
      : estado.columnas.flatMap((columna) => {
          const tramo = tramosHorizontales(columna.tubo.poligono, y)[0]
          if (!tramo || y > columna.tope) return []
          const p = estado.presion([(tramo[0] + tramo[1]) / 2, y])
          return p === null ? [] : [{ x: tramo[1], math: `${presion(p - pAtm)}` }]
        })

  /**
   * Liquid above height y in a tube's column, from the top down. The main
   * liquid is continuous through the base, so its stretch reaches all the way
   * down (that also covers points in the base itself).
   */
  const sobreAltura = (columna: Columna, altura: number) =>
    columna.tramos
      .map((tramo) => ({ tramo, h: Math.max(0, tramo.y1 - Math.max(altura, tramo.capa ? tramo.y0 : -Infinity)) }))
      .filter(({ h }) => h > 1e-9)
      .reverse()
  const presionEnColumna = (columna: Columna, altura: number) =>
    sobreAltura(columna, altura).reduce((suma, { tramo, h }) => suma + tramo.rho * g * h, pAtm)

  const tuboDelPunto = estado.tuboEn(puntoEfectivo)
  const columnaDelPunto = estado.columnas.find((c) => c.tubo === tuboDelPunto) ?? estado.columnas[0]

  /** Moves the point, in its own column, to the height with this absolute pressure. */
  function cambiarPresionAbsoluta(objetivo: number) {
    let abajo = geo.yMin
    let arriba = columnaDelPunto.tope
    for (let i = 0; i < 60; i++) {
      const medio = (abajo + arriba) / 2
      if (presionEnColumna(columnaDelPunto, medio) > objetivo) abajo = medio
      else arriba = medio
    }
    actualizar({ punto: sobreLiquido([puntoEfectivo[0], (abajo + arriba) / 2]) }, 'punto')
  }

  // --- Liquids ------------------------------------------------------------------

  function cambiarCantidad(areaSI: number, clave: string | null) {
    actualizar({ areaBase: Math.min(Math.max(areaSI, estado.areaMinima), estado.areaMaxima) }, clave)
  }

  /** Main liquid's density: it has to stay denser than everything poured on it. */
  function cambiarDensidadBase(rho: number, clave: string | null) {
    actualizar({ rhoBase: Math.max(rho, rhoMaximaVertida + 1) }, clave)
  }

  /** Whether a set of poured liquids fits with the current amount of main liquid. */
  const cabe = (nuevasCapas: Record<string, CapaTubo[]>) => {
    const e = resolverVasos(escenarioCon({ capas: nuevasCapas }))
    return e.areaMinima <= areaBase + 1e-12 && areaBase <= e.areaMaxima + 1e-12
  }

  /**
   * Changes a poured liquid's thickness, as far as it fits: past that, the
   * main liquid would empty out of the tube into the base, or a tube would spill.
   */
  function cambiarEspesor(tuboId: string, capaId: string, espesor: number, clave: string | null) {
    const actual = capas[tuboId].find((c) => c.id === capaId)!.espesor
    const con = (e: number) => ({
      ...capas,
      [tuboId]: capas[tuboId].map((c) => (c.id === capaId ? { ...c, espesor: e } : c)),
    })
    let objetivo = Math.max(ESPESOR_MINIMO, espesor)
    if (!cabe(con(objetivo))) {
      let valido = actual
      let invalido = objetivo
      for (let i = 0; i < 40; i++) {
        const medio = (valido + invalido) / 2
        if (cabe(con(medio))) valido = medio
        else invalido = medio
      }
      objetivo = valido
    }
    actualizar({ capas: con(objetivo) }, clave)
  }

  /** A poured liquid's density: it has to stay lighter than the main liquid. */
  function cambiarDensidadVertida(tuboId: string, capaId: string, rho: number, clave: string | null) {
    const ajustada = Math.min(rho, rhoBase - 1)
    actualizar(
      { capas: { ...capas, [tuboId]: capas[tuboId].map((c) => (c.id === capaId ? { ...c, rho: ajustada } : c)) } },
      clave,
    )
  }

  /**
   * Drags the top of stretch `j` in tube `indice` to height y. For the main
   * liquid that's a change in its amount. For a poured liquid it's a change in
   * its thickness, but changing a thickness moves the whole column (the main
   * liquid sinks here and rises in the other tubes), so the thickness that
   * puts that top right at y is found by bisection.
   */
  function moverLimite(indice: number, j: number, altura: number) {
    const columna = estado.columnas[indice]
    const tramo = columna.tramos[j]
    const tuboId = columna.tubo.tubo.id
    const clave = `limite-${tuboId}-${j}`
    if (!tramo.capa) {
      cambiarCantidad(areaParaNivel(escenarioCon(), indice, altura), clave)
      return
    }
    const capaId = tramo.capa.id
    const con = (e: number) => ({
      ...capas,
      [tuboId]: capas[tuboId].map((c) => (c.id === capaId ? { ...c, espesor: e } : c)),
    })
    const topeCon = (e: number) =>
      resolverVasos(escenarioCon({ capas: con(e) })).columnas[indice].tramos.find((t) => t.capa?.id === capaId)!.y1

    // Thickest it can get without emptying the tube or making anything spill.
    let maximo = columna.tubo.tubo.alto
    if (!cabe(con(maximo))) {
      let valido = tramo.capa.espesor
      let invalido = maximo
      for (let i = 0; i < 40; i++) {
        const medio = (valido + invalido) / 2
        if (cabe(con(medio))) valido = medio
        else invalido = medio
      }
      maximo = valido
    }

    let espesor: number
    if (topeCon(ESPESOR_MINIMO) >= altura) espesor = ESPESOR_MINIMO
    else if (topeCon(maximo) <= altura) espesor = maximo
    else {
      let abajo = ESPESOR_MINIMO
      let arriba = maximo
      for (let i = 0; i < 40; i++) {
        const medio = (abajo + arriba) / 2
        if (topeCon(medio) < altura) abajo = medio
        else arriba = medio
      }
      espesor = (abajo + arriba) / 2
    }
    actualizar({ capas: con(espesor) }, clave)
  }

  /** Pours a lighter liquid into a tube: 5 cm of it, or as much as fits. */
  function echarLiquido(tuboId: string) {
    const opcion = liquidosMasLivianos[0]
    if (!opcion) return
    const propias = capas[tuboId] ?? []
    const id = nuevoId('capa')
    const con = (espesor: number) => ({ ...capas, [tuboId]: [...propias, { id, rho: opcion.rho, espesor }] })
    if (!cabe(con(ESPESOR_MINIMO))) return
    let valido = ESPESOR_MINIMO
    let invalido = 0.05
    if (cabe(con(invalido))) valido = invalido
    else
      for (let i = 0; i < 40; i++) {
        const medio = (valido + invalido) / 2
        if (cabe(con(medio))) valido = medio
        else invalido = medio
      }
    actualizar({ capas: con(valido) }, null)
  }

  function quitarLiquido(tuboId: string, capaId: string) {
    actualizar({ capas: { ...capas, [tuboId]: capas[tuboId].filter((c) => c.id !== capaId) } }, null)
  }

  // --- Geometry -------------------------------------------------------------------

  /**
   * Moves the base and tubes towards a new arrangement, as far as it stays
   * valid (no overlaps, tubes on the base). If the liquid no longer fits it
   * spills (or tops up) to the nearest amount that does.
   */
  function cambiarGeometria(objetivo: { base: Base; tubos: Tubo[] }, clave: string | null, nuevasCapas = capas) {
    const nuevo = acercarSistema({ base, tubos }, objetivo)
    const e = resolverVasos({ ...escenarioCon(), sistema: construirSistema(nuevo.base, nuevo.tubos), capas: nuevasCapas })
    actualizar({ base: nuevo.base, tubos: nuevo.tubos, capas: nuevasCapas, areaBase: e.areaBase }, clave)
  }

  const conTubo = (id: string, cambios: Partial<Tubo>) => tubos.map((t) => (t.id === id ? { ...t, ...cambios } : t))

  function moverBase([x, yBase]: Punto) {
    cambiarGeometria({ base: { ...base, x, y: yBase }, tubos }, 'mover-base')
  }

  function moverTubo(id: string, xMundo: number) {
    cambiarGeometria({ base, tubos: conTubo(id, { x: xMundo - base.x }) }, `mover-${id}`)
  }

  /**
   * Resizes the base from one edge: the opposite edge stays put, unless Alt
   * is held (`simetrico`), which grows it around its center. Tubes keep their
   * place in the scene either way.
   *
   * Everything is measured from the geometry as it was when the handle was
   * grabbed, so letting go of Alt mid-drag puts the opposite edge back where
   * it was, as if Alt had never been pressed.
   */
  function bordeBase(borde: BordeBase, [x, yBorde]: Punto, simetrico: boolean) {
    const origen = geometriaAlAgarrar.current ?? { base, tubos }
    const b0 = origen.base
    if (borde === 'abajo') {
      // The base grows downwards and the tubes don't move.
      cambiarGeometria({ base: { ...b0, y: yBorde, alto: b0.y + b0.alto - yBorde }, tubos: origen.tubos }, 'base-abajo')
      return
    }
    const centro = b0.x + b0.ancho / 2
    let izquierda = b0.x
    let derecha = b0.x + b0.ancho
    if (simetrico) {
      const mitad = Math.abs(x - centro)
      izquierda = centro - mitad
      derecha = centro + mitad
    } else if (borde === 'izquierda') izquierda = x
    else derecha = x
    const corrimiento = b0.x - izquierda
    cambiarGeometria(
      {
        base: { ...b0, x: izquierda, ancho: derecha - izquierda },
        tubos: origen.tubos.map((t) => ({ ...t, x: t.x + corrimiento })),
      },
      `base-${borde}`,
    )
  }

  /**
   * Resizes a tube from one edge: the opposite wall stays put (so its center
   * moves), unless Alt is held (`simetrico`), which widens it around its
   * center. Measured from the tube as it was when the handle was grabbed, so
   * letting go of Alt puts the opposite wall back where it was.
   */
  function bordeTubo(id: string, borde: BordeTubo, [x, yBorde]: Punto, simetrico: boolean) {
    const origen = geometriaAlAgarrar.current ?? { base, tubos }
    const tubo = origen.tubos.find((t) => t.id === id) ?? tubos.find((t) => t.id === id)!
    if (borde === 'arriba') {
      cambiarGeometria({ base, tubos: conTubo(id, { alto: yBorde - geo.techo }) }, `alto-${id}`)
      return
    }
    const centro = origen.base.x + tubo.x
    const minimo = 0.002
    let izquierda = centro - tubo.ancho / 2
    let derecha = centro + tubo.ancho / 2
    if (simetrico) {
      const mitad = Math.max(Math.abs(x - centro), minimo / 2)
      izquierda = centro - mitad
      derecha = centro + mitad
    } else if (borde === 'izquierda') izquierda = Math.min(x, derecha - minimo)
    else derecha = Math.max(x, izquierda + minimo)
    cambiarGeometria(
      { base, tubos: conTubo(id, { ancho: derecha - izquierda, x: (izquierda + derecha) / 2 - base.x }) },
      `ancho-${id}`,
    )
  }

  function agregarTubo() {
    if (tubos.length >= MAXIMO_TUBOS) return
    const ultimo = tubosOrdenados[tubosOrdenados.length - 1]
    const nuevo: Tubo = { id: nuevoId('tubo'), forma: 'recto', ancho: 0.04, alto: 0.5, x: 0 }
    nuevo.x = ultimo.x + semiAnchoMaximo(ultimo) + SEPARACION_NUEVO + semiAnchoMaximo(nuevo)
    // The base grows to the right if the new tube doesn't fit on it.
    const ancho = Math.max(base.ancho, nuevo.x + nuevo.ancho / 2 + SEPARACION_MINIMA)
    const nuevaBase = { ...base, ancho }
    const e = resolverVasos({ ...escenarioCon(), sistema: construirSistema(nuevaBase, [...tubos, nuevo]) })
    actualizar({ base: nuevaBase, tubos: [...tubos, nuevo], areaBase: e.areaBase }, null)
    setSeleccion({ tipo: 'tubo', id: nuevo.id })
  }

  function quitarTubo(id: string) {
    if (tubos.length <= MINIMO_TUBOS) return
    cambiarGeometria(
      { base, tubos: tubos.filter((t) => t.id !== id) },
      null,
      Object.fromEntries(Object.entries(capas).filter(([tuboId]) => tuboId !== id)),
    )
    setSeleccion(null)
  }

  function cambiarParametro(clave: Parametro, valor: number) {
    actualizar({ parametros: { ...parametros, [clave]: valor } }, `parametro-${clave}`)
  }

  // --- Readouts -----------------------------------------------------------------

  const lecturas: Lectura[] = [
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
    ...(['g', 'pAtm'] as const).map((clave, i) => {
      const def = PARAMETROS[clave]
      return {
        id: clave,
        nombre: def.nombre,
        separador: i === 0,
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
            etiquetaPresets="Lugar"
          />
        ),
      }
    }),
  ]

  // --- Side panel: what's shown depends on the selection ---------------------------

  /** "Label: value" row for a length, in the unit picked in the panel's header. */
  const campoLongitud = (etiqueta: string, valor: number, onCambiar: (v: number) => void, permitirNegativos = false) => (
    <Fila etiqueta={etiqueta}>
      <div className="w-24">
        <NumberField
          value={fromSI(valor, unidades.longitud, 'length')}
          onChange={(v) => onCambiar(toSI(v, unidades.longitud, 'length'))}
          ariaLabel={`${etiqueta} en ${unidades.longitud}`}
          permitirNegativos={permitirNegativos}
        />
      </div>
      <span className="w-8 text-sm text-neutral-500 dark:text-neutral-400">
        <InlineMath math={unitToLatex(unidades.longitud)} />
      </span>
    </Fila>
  )

  const encabezado = (titulo: ReactNode, extra?: ReactNode) => (
    <div className="flex items-center justify-between gap-2">
      <span className="flex min-w-0 items-center gap-1 text-sm font-medium text-neutral-800 dark:text-neutral-200">
        {titulo}
      </span>
      <div className="flex items-center gap-1">
        {extra}
        <UnitSelect
          kind="length"
          value={unidades.longitud}
          onChange={(u) => setUnidad('longitud', u)}
          ariaLabel="Unidad de longitud"
        />
      </div>
    </div>
  )

  const botonAgregarTubo = (
    <button
      type="button"
      onClick={agregarTubo}
      disabled={tubos.length >= MAXIMO_TUBOS}
      className="w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm text-neutral-600 transition hover:border-sky-400 hover:text-sky-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-neutral-600 dark:text-neutral-400 dark:hover:border-sky-500 dark:hover:text-sky-400"
    >
      + Agregar tubo
    </button>
  )

  let panel: ReactNode
  if (seleccion?.tipo === 'base') {
    panel = (
      <div className="space-y-3">
        {encabezado('Base')}
        {campoLongitud('Ancho', base.ancho, (v) => cambiarGeometria({ base: { ...base, ancho: v }, tubos }, 'base-ancho'))}
        {campoLongitud('Alto', base.alto, (v) => cambiarGeometria({ base: { ...base, alto: v }, tubos }, 'base-alto'))}
        {campoLongitud('Posición x', base.x, (v) => moverBase([v, base.y]), true)}
        {campoLongitud('Posición y', base.y, (v) => moverBase([base.x, v]), true)}
        <div className={`pt-3 ${SEPARADOR}`}>{botonAgregarTubo}</div>
      </div>
    )
  } else if (seleccion?.tipo === 'tubo' && tubos.some((t) => t.id === seleccion.id)) {
    const tubo = tubos.find((t) => t.id === seleccion.id)!
    const numero = numeroDeTubo(tubo.id)
    const propias = ordenarCapasTubo(capas[tubo.id] ?? []).reverse()
    panel = (
      <div className="space-y-3">
        {encabezado(
          <>
            <span className="shrink-0">Tubo {numero}</span>
            <span className="shrink-0">
              <SelectorDiscreto
                valor={tubo.forma}
                opciones={FORMAS_TUBO}
                onCambiar={(forma) =>
                  cambiarGeometria({ base, tubos: conTubo(tubo.id, { forma: forma as FormaTubo }) }, null)
                }
                etiqueta={`Forma del tubo ${numero}`}
              />
            </span>
          </>,
        )}
        {campoLongitud('Ancho', tubo.ancho, (v) =>
          cambiarGeometria({ base, tubos: conTubo(tubo.id, { ancho: v }) }, `ancho-${tubo.id}`),
        )}
        {campoLongitud('Alto', tubo.alto, (v) =>
          cambiarGeometria({ base, tubos: conTubo(tubo.id, { alto: v }) }, `alto-${tubo.id}`),
        )}
        {campoLongitud('Posición x en la base', tubo.x, (v) =>
          cambiarGeometria({ base, tubos: conTubo(tubo.id, { x: v }) }, `mover-${tubo.id}`),
        )}
        {(propias.length > 0 || liquidosMasLivianos.length > 0) && (
          <div className={`space-y-3 pt-3 ${SEPARADOR}`}>
            {propias.map((capa) => (
              <div key={capa.id} className="space-y-2">
                <Fila etiqueta="Líquido">
                  <span
                    className={`h-2.5 w-2.5 shrink-0 rounded-sm ${colorDeCapa(capa.id, capa.rho).muestra}`}
                    aria-hidden
                  />
                  <SelectorDiscreto
                    valor={fluidoConDensidad(capa.rho)?.id ?? ''}
                    opciones={liquidosMasLivianos}
                    onCambiar={(id) => {
                      const fluido = FLUIDOS.find((f) => f.id === id)
                      if (fluido) cambiarDensidadVertida(tubo.id, capa.id, fluido.rho, null)
                    }}
                    etiqueta="Líquido vertido"
                    vacio="Personalizado"
                  />
                  <button
                    type="button"
                    onClick={() => quitarLiquido(tubo.id, capa.id)}
                    aria-label={`Quitar ${nombreLiquido(capa.rho).toLowerCase()} del tubo ${numero}`}
                    title="Quitar este líquido"
                    className="rounded px-1 text-neutral-400 transition hover:text-red-600 dark:text-neutral-500 dark:hover:text-red-400"
                  >
                    ×
                  </button>
                </Fila>
                <Fila etiqueta="Densidad">
                  <CampoConUnidad
                    valor={capa.rho}
                    kind="density"
                    unidad={unidades.densidad}
                    onUnidad={(u) => setUnidad('densidad', u)}
                    onCambiar={(v) => cambiarDensidadVertida(tubo.id, capa.id, v, `densidad-${capa.id}`)}
                    nombre={`Densidad de ${nombreLiquido(capa.rho).toLowerCase()}`}
                  />
                </Fila>
                <Fila etiqueta="Espesor">
                  <CampoConUnidad
                    valor={capa.espesor}
                    kind="length"
                    unidad={unidades.longitud}
                    onUnidad={(u) => setUnidad('longitud', u)}
                    onCambiar={(v) => cambiarEspesor(tubo.id, capa.id, v, `espesor-${capa.id}`)}
                    nombre={`Espesor de ${nombreLiquido(capa.rho).toLowerCase()}`}
                  />
                </Fila>
              </div>
            ))}
            {liquidosMasLivianos.length > 0 && (
              <button
                type="button"
                onClick={() => echarLiquido(tubo.id)}
                className="text-xs text-sky-600 hover:underline dark:text-sky-400"
              >
                + Echar otro líquido en este tubo
              </button>
            )}
          </div>
        )}
        {tubos.length > MINIMO_TUBOS && (
          <div className={`pt-3 ${SEPARADOR}`}>
            <button
              type="button"
              onClick={() => quitarTubo(tubo.id)}
              className="w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm text-neutral-600 transition hover:border-red-400 hover:text-red-600 dark:border-neutral-600 dark:text-neutral-400 dark:hover:border-red-500 dark:hover:text-red-400"
            >
              Remover este tubo
            </button>
          </div>
        )}
      </div>
    )
  } else {
    panel = (
      <div className="space-y-3">
        <div className="space-y-3">
          <Fila etiqueta="Líquido base">
            <span className={`h-2.5 w-2.5 shrink-0 rounded-sm ${colorBase.muestra}`} aria-hidden />
            <SelectorDiscreto
              valor={fluidoConDensidad(rhoBase)?.id ?? ''}
              opciones={FLUIDOS.filter((f) => f.rho > rhoMaximaVertida)}
              onCambiar={(id) => {
                const fluido = FLUIDOS.find((f) => f.id === id)
                if (fluido) cambiarDensidadBase(fluido.rho, null)
              }}
              etiqueta="Líquido de la base"
              vacio="Personalizado"
            />
          </Fila>
          <Fila etiqueta="Densidad">
            <CampoConUnidad
              valor={rhoBase}
              kind="density"
              unidad={unidades.densidad}
              onUnidad={(u) => setUnidad('densidad', u)}
              onCambiar={(v) => cambiarDensidadBase(v, 'densidad-base')}
              nombre="Densidad del líquido de la base"
            />
          </Fila>
          <Fila etiqueta="Cantidad">
            <CampoConUnidad
              valor={estado.areaBase * PROFUNDIDAD}
              kind="volume"
              unidad={unidades.volumen}
              onUnidad={(u) => setUnidad('volumen', u)}
              onCambiar={(v) => cambiarCantidad(v / PROFUNDIDAD, 'cantidad')}
              nombre="Cantidad de líquido"
            />
          </Fila>
        </div>
        <div className={`space-y-2 pt-3 ${SEPARADOR}`}>{botonAgregarTubo}</div>
      </div>
    )
  }

  // --- Derivation -----------------------------------------------------------------

  const simboloRho = (rho: number, esBase: boolean) => {
    const fluido = fluidoConDensidad(rho)
    return fluido ? `\\rho_{\\text{${fluido.nombre.toLowerCase()}}}` : esBase ? '\\rho_{0}' : '\\rho_{1}'
  }
  const simboloH = (rho: number, esBase: boolean) => {
    const fluido = fluidoConDensidad(rho)
    return fluido ? `h_{\\text{${fluido.nombre.toLowerCase()}}}` : esBase ? 'h_{0}' : 'h_{1}'
  }
  const enSI = (v: number, unidad: string) => `${numeroLatex(v, 6)}\\,${unidad}`

  /** Liquid above height y in a column, top first, as symbolic and substituted terms. */
  function terminosColumna(columna: Columna, altura: number) {
    const tramos = sobreAltura(columna, altura)
    return {
      simbolico: tramos.map(
        ({ tramo }) => `${simboloRho(tramo.rho, !tramo.capa)} \\cdot g \\cdot ${simboloH(tramo.rho, !tramo.capa)}`,
      ),
      valores: tramos.map(
        ({ tramo, h }) =>
          `${enSI(tramo.rho, '\\text{kg/m}^3')} \\cdot ${enSI(g, '\\text{m/s}^2')} \\cdot ${enSI(h, '\\text{m}')}`,
      ),
    }
  }
  const sumar = (partes: string[]) => (partes.length > 0 ? partes.join(' + ') : '0')
  const terminosPunto = terminosColumna(columnaDelPunto, y)

  // Equilibrium across tubes, at the interface of the first tube with poured liquid.
  const conVertido = estado.columnas.findIndex((c) => c.tramos.length > 1)
  const otro =
    conVertido >= 0
      ? (estado.columnas.find((c, k) => k !== conVertido && c.tramos.length === 1) ??
        estado.columnas.find((_, k) => k !== conVertido))
      : undefined
  const equilibrio =
    conVertido >= 0 && otro
      ? (() => {
          const a = estado.columnas[conVertido]
          const nivel = a.nivelBase
          const izquierda = terminosColumna(a, nivel)
          const derecha = terminosColumna(otro, nivel)
          return {
            a: conVertido + 1,
            b: estado.columnas.indexOf(otro) + 1,
            formula: `P_{\\text{atm}} + ${sumar(izquierda.simbolico)} = P_{\\text{atm}} + ${sumar(derecha.simbolico)}`,
            reemplazo: `${sumar(izquierda.valores)} = ${sumar(derecha.valores)}`,
            resultado: `${presion(presionEnColumna(a, nivel))} = ${presion(presionEnColumna(otro, nivel))}`,
          }
        })()
      : null

  const l = limitesDe(sistema.contorno)
  const ancho = l.xMax - l.xMin
  const contenido: Marco = { xMin: l.xMin - 0.45 * ancho, xMax: l.xMax + 0.25 * ancho, yMin: l.yMin, yMax: l.yMax }

  return (
    <div className="space-y-6">
      <div className={CAJA}>
        <h2 className={ROTULO}>Vasos comunicantes</h2>
        <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
          Tocá la base o un tubo para editarlo o moverlo · arrastrá el punto rojo para medir la presión · arrastrá la
          superficie de un tubo para agregar o sacar líquido
        </p>
        <div className="mt-3">
          <Escena
            contenido={marcoCongelado ?? contenido}
            proporcionMinima={0.7}
            anclaje="centro"
            ariaLabel={`Vasos comunicantes con ${tubos.length} tubos`}
            panel={panel}
            superpuesto={<Lecturas lecturas={lecturas} />}
            ayuda="Al arrastrar: Shift mueve en un solo eje, Ctrl ajusta a la grilla y Alt mueve con precisión · Ctrl+Z deshace y Ctrl+Y rehace · Esc deselecciona"
            onFondo={() => setSeleccion(null)}
          >
            <VasosDibujo
              sistema={sistema}
              estado={estado}
              colorBase={colorBase}
              colorDeCapa={colorDeCapa}
              seleccion={seleccion}
              onSeleccionar={setSeleccion}
              onMoverLimite={moverLimite}
              onMoverBase={moverBase}
              onMoverTubo={moverTubo}
              onBordeBase={bordeBase}
              onBordeTubo={bordeTubo}
              onAgarrar={() => {
                setMarcoCongelado(contenido)
                geometriaAlAgarrar.current = { base, tubos }
              }}
              onSoltar={() => {
                setMarcoCongelado(null)
                geometriaAlAgarrar.current = null
              }}
            />
            <Isobara
              punto={puntoEfectivo}
              etiquetas={etiquetasIsobara}
              xMin={l.xMin}
              xMax={l.xMax}
              onMover={(p) => actualizar({ punto: sobreLiquido(p) }, 'punto')}
            />
          </Escena>
        </div>

        <div className={`mt-5 pt-5 ${SEPARADOR}`}>
          <div className="grid gap-6 lg:grid-cols-2">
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
        <h2 className={ROTULO}>Cálculo</h2>
        <div className="mt-3 grid gap-6 md:grid-cols-2">
          <div>
            <p className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
              Presión en el punto (<InlineMath math="P_{\text{abs}}" />)
            </p>
            <PasosFormula
              formula={`P_{\\text{abs}} = P_{\\text{atm}} + ${sumar(terminosPunto.simbolico)}`}
              reemplazo={`P_{\\text{abs}} = ${enSI(pAtm, '\\text{Pa}')} + ${sumar(terminosPunto.valores)}`}
              resultado={`P_{\\text{abs}} = ${presion(pAbs)}`}
            />
          </div>
          {equilibrio ? (
            <div>
              <p className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
                Equilibrio entre el tubo {equilibrio.a} y el tubo {equilibrio.b}
              </p>
              <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                A la altura de la interfaz del tubo {equilibrio.a}, los dos puntos están en el mismo líquido conectado:
                tienen la misma presión.
              </p>
              <PasosFormula formula={equilibrio.formula} reemplazo={equilibrio.reemplazo} resultado={equilibrio.resultado} />
            </div>
          ) : (
            <div>
              <p className="text-sm font-medium text-neutral-700 dark:text-neutral-300">Mismo nivel en todos los tubos</p>
              <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                Con un solo líquido, la presión en la base es la misma bajo todos los tubos, así que el líquido sube a la
                misma altura en cada uno, sin importar su forma.
              </p>
              <PasosFormula
                formula={`P_{\\text{atm}} + \\rho \\cdot g \\cdot h_1 = P_{\\text{atm}} + \\rho \\cdot g \\cdot h_2 \\;\\Rightarrow\\; h_1 = h_2`}
                reemplazo={estado.columnas
                  .map((c, k) => `h_{${k + 1}} = ${enSI(c.tope - geo.techo, '\\text{m}')}`)
                  .join(',\\quad ')}
                resultado={`h = ${conUnidad(estado.columnas[0].tope - geo.techo, 'length', unidades.longitud)}`}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
