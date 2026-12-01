import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { InlineMath } from 'react-katex'
import { numeroLatex } from '../lib/formato'
import { niceNumber } from '../lib/niceScale'
import type { PlotPoint } from '../lib/plot'
import BotonReencuadrar from './escena/BotonReencuadrar'
import { marcas } from './escena/camara'
import {
  ANCHO_LIENZO as ANCHO,
  anchoBandaIzquierda,
  BANDA_INFERIOR,
  BANDA_IZQUIERDA,
  CLASE_AYUDA,
  textoDeMarca,
  type EjeRegla,
} from './escena/lienzo'
import { Cuadricula, Reglas } from './escena/Reglas'

/**
 * Plot of a function y = f(x), drawn as plain SVG on the same canvas as the
 * simulation scenes: same grid, same translucent rulers, same label sizes,
 * same pan/zoom gestures and "Reencuadrar" button. Unlike a scene, each axis
 * has its own scale (they carry different units), but auto-framing still
 * picks scales that make the grid cells square.
 */

// Which physical quantity a chart plots, not a literal color — each is a
// distinct hue so the sequence of charts under a calculator (position,
// velocity, acceleration) is visually distinguishable at a glance.
const COLORES = {
  blue: { trazo: 'stroke-sky-600 dark:stroke-sky-400', relleno: 'fill-sky-600 dark:fill-sky-400' },
  green: { trazo: 'stroke-green-600 dark:stroke-green-400', relleno: 'fill-green-600 dark:fill-green-400' },
  red: { trazo: 'stroke-red-600 dark:stroke-red-400', relleno: 'fill-red-600 dark:fill-red-400' },
} as const

type ChartColor = keyof typeof COLORES

/** Target size of a grid cell, SVG units: the same density as the scenes' grid (width / 10). */
const CELDA = ANCHO / 10
/** Free room kept between the data and the edges of the plotting area, SVG units. */
const MARGEN = 16
/** How far the user may zoom in or out from the automatic framing. */
const ZOOM_MAXIMO = 50
const SUAVIZADO_MS = 90
const UMBRAL_ARRASTRE = 3
const MUESTRAS_ENCUADRE = 64
const MUESTRAS_CURVA = 240

/** World point at the center of the SVG and SVG units per world unit on each axis. */
interface Vista {
  cx: number
  cy: number
  sx: number
  sy: number
}

interface Datos {
  xMin: number
  xMax: number
  yMin: number
  yMax: number
}

interface Arrastre {
  x: number
  y: number
  vista: Vista
  /** SVG units per screen pixel. */
  unidadesPorPixel: number
  movido: boolean
}

interface Hover {
  x: number
  /** Pointer position inside the canvas, px, for the tooltip. */
  left: number
  top: number
  ancho: number
}

interface FunctionChartProps {
  /** The function to plot. Sampled on every render over the visible range, so it stays exact at any zoom. */
  fn: (x: number) => number
  /** The physically meaningful interval of the independent variable. */
  domain: [number, number]
  /** Points to mark with a dot and dashed projections to both rulers. */
  markers?: PlotPoint[]
  /** Which hue plots the curve — semantic per quantity, not a literal color (defaults to "blue"). */
  color?: ChartColor
  /** LaTeX symbol of the independent variable (defaults to "t"). */
  xSymbol?: string
  /** LaTeX unit of the independent variable (defaults to seconds). */
  xUnit?: string
  /** LaTeX symbol of the plotted quantity (defaults to "x"). */
  ySymbol?: string
  /** LaTeX unit of the plotted quantity (defaults to metres). */
  yUnit?: string
}

export default function FunctionChart({
  fn,
  domain,
  markers = [],
  color = 'blue',
  xSymbol = 't',
  xUnit = '\\text{s}',
  ySymbol = 'x',
  yUnit = '\\text{m}',
}: FunctionChartProps) {
  const svgRef = useRef<SVGSVGElement>(null)
  const lienzoRef = useRef<HTMLDivElement>(null)
  const [proporcion, setProporcion] = useState<number | null>(null)
  const [vista, setVista] = useState<Vista | null>(null)
  const [manual, setManual] = useState(false)
  const [arrastrando, setArrastrando] = useState(false)
  const [hover, setHover] = useState<Hover | null>(null)
  const vistaRef = useRef<Vista | null>(null)
  const objetivoRef = useRef<Vista | null>(null)
  /** The automatic framing, kept as the reference for the zoom limits. */
  const encuadreRef = useRef<Vista | null>(null)
  const animacionRef = useRef<number | null>(null)
  const arrastreRef = useRef<Arrastre | null>(null)

  const [dLo, dHi] = [Math.min(...domain), Math.max(...domain)]
  const { xMin, xMax, yMin, yMax } = datosDe(fn, dLo, dHi, markers)

  const mostrar = useCallback((v: Vista) => {
    vistaRef.current = v
    setVista(v)
  }, [])

  const detenerAnimacion = useCallback(() => {
    if (animacionRef.current !== null) cancelAnimationFrame(animacionRef.current)
    animacionRef.current = null
  }, [])

  const animarHacia = useCallback(
    (objetivo: Vista) => {
      objetivoRef.current = objetivo
      if (animacionRef.current !== null) return
      let anterior = performance.now()
      const cuadro = (ahora: number) => {
        const actual = vistaRef.current
        const destino = objetivoRef.current
        if (!actual || !destino) {
          animacionRef.current = null
          return
        }
        const k = 1 - Math.exp(-Math.max(0, ahora - anterior) / SUAVIZADO_MS)
        anterior = ahora
        const siguiente = acercar(actual, destino, k)
        if (casiIguales(siguiente, destino)) {
          mostrar(destino)
          animacionRef.current = null
          return
        }
        mostrar(siguiente)
        animacionRef.current = requestAnimationFrame(cuadro)
      }
      animacionRef.current = requestAnimationFrame(cuadro)
    },
    [mostrar],
  )

  useEffect(() => detenerAnimacion, [detenerAnimacion])

  // A pan in progress ends if the window loses focus (the pointer release would never arrive).
  useEffect(() => {
    if (!arrastrando) return
    const alPerderFoco = () => {
      arrastreRef.current = null
      setArrastrando(false)
    }
    window.addEventListener('blur', alPerderFoco)
    return () => window.removeEventListener('blur', alPerderFoco)
  }, [arrastrando])

  useLayoutEffect(() => {
    const lienzo = lienzoRef.current
    if (!lienzo) return
    const medir = () => {
      const { width, height } = lienzo.getBoundingClientRect()
      if (width > 0 && height > 0) setProporcion(height / width)
    }
    medir()
    const observador = new ResizeObserver(medir)
    observador.observe(lienzo)
    return () => observador.disconnect()
  }, [])

  // Auto-framing: follow the data whenever it changes, unless the user took over.
  // The very first framing jumps straight there instead of animating from nowhere.
  useLayoutEffect(() => {
    if (proporcion === null) return
    const objetivo = encuadrar({ xMin, xMax, yMin, yMax }, ANCHO * proporcion)
    encuadreRef.current = objetivo
    if (manual) return
    if (vistaRef.current === null) {
      objetivoRef.current = objetivo
      mostrar(objetivo)
    } else {
      animarHacia(objetivo)
    }
  }, [xMin, xMax, yMin, yMax, proporcion, manual, mostrar, animarHacia])

  const pasarAManual = useCallback(
    (v: Vista) => {
      detenerAnimacion()
      objetivoRef.current = v
      mostrar(v)
      setManual(true)
    },
    [detenerAnimacion, mostrar],
  )

  function reencuadrar() {
    setManual(false)
    if (encuadreRef.current) animarHacia(encuadreRef.current)
  }

  // Wheel zoom around the cursor, both axes by the same factor. Registered by
  // hand because React's wheel listener is passive and can't stop the page from scrolling.
  const alRodar = useEffectEvent((e: WheelEvent) => {
    const svg = svgRef.current
    const v = vistaRef.current
    const referencia = encuadreRef.current
    if (!svg || !v || !referencia || proporcion === null) return
    e.preventDefault()
    const rect = svg.getBoundingClientRect()
    const X = ((e.clientX - rect.left) / rect.width) * ANCHO
    const Y = ((e.clientY - rect.top) / rect.height) * ANCHO * proporcion
    const wx = v.cx + (X - ANCHO / 2) / v.sx
    const wy = v.cy - (Y - (ANCHO * proporcion) / 2) / v.sy
    const delta = e.deltaY * (e.deltaMode === 1 ? 16 : 1)
    const zoom = Math.min(
      ZOOM_MAXIMO,
      Math.max(1 / ZOOM_MAXIMO, (v.sx / referencia.sx) * Math.exp(-delta * 0.0015)),
    )
    const sx = referencia.sx * zoom
    const sy = (v.sy / v.sx) * sx
    pasarAManual({
      cx: wx - (X - ANCHO / 2) / sx,
      cy: wy + (Y - (ANCHO * proporcion) / 2) / sy,
      sx,
      sy,
    })
  })

  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const manejador = (e: WheelEvent) => alRodar(e)
    svg.addEventListener('wheel', manejador, { passive: false })
    return () => svg.removeEventListener('wheel', manejador)
  }, [])

  const { trazo, relleno } = COLORES[color]
  const alto = ANCHO * (proporcion ?? 0.4)
  const yRegla = alto - BANDA_INFERIOR

  let contenido = null
  let bandaIzquierda = BANDA_IZQUIERDA
  if (vista) {
    const X = (x: number) => ANCHO / 2 + (x - vista.cx) * vista.sx
    const Y = (y: number) => alto / 2 - (y - vista.cy) * vista.sy
    const ejeX: EjeRegla = {
      min: vista.cx - ANCHO / 2 / vista.sx,
      max: vista.cx + ANCHO / 2 / vista.sx,
      paso: niceNumber(CELDA / vista.sx, true),
      a: X,
      texto: textoDeMarca,
    }
    const ejeY: EjeRegla = {
      min: vista.cy - alto / 2 / vista.sy,
      max: vista.cy + alto / 2 / vista.sy,
      paso: niceNumber(CELDA / vista.sy, true),
      a: Y,
      texto: textoDeMarca,
    }
    bandaIzquierda = anchoBandaIzquierda(marcas(ejeY.min, ejeY.max, ejeY.paso).map((v) => textoDeMarca(v)))

    // Far-off points are clamped so the path data stays reasonable when zoomed in.
    const limitarY = (v: number) => Math.min(alto * 10, Math.max(-alto * 9, Y(v)))
    const desde = Math.max(dLo, ejeX.min)
    const hasta = Math.min(dHi, ejeX.max)
    let curva = ''
    if (hasta >= desde) {
      let abierta = false
      for (let i = 0; i <= MUESTRAS_CURVA; i++) {
        const x = desde + ((hasta - desde) * i) / MUESTRAS_CURVA
        const y = fn(x)
        if (!Number.isFinite(y)) {
          abierta = false
          continue
        }
        curva += `${abierta ? 'L' : 'M'}${X(x).toFixed(2)},${limitarY(y).toFixed(2)}`
        abierta = true
      }
    }

    const puntos = markers.filter((m) => Number.isFinite(m.t) && Number.isFinite(m.x))
    const proyecciones = puntos
      .map((m) => `M${X(m.t).toFixed(2)},${Y(m.x).toFixed(2)}V${yRegla}M${X(m.t).toFixed(2)},${Y(m.x).toFixed(2)}H${bandaIzquierda}`)
      .join('')
    const yHover = hover ? fn(hover.x) : NaN

    contenido = (
      <>
        <Cuadricula x={ejeX} y={ejeY} alto={alto} />
        <path
          d={proyecciones}
          className="stroke-neutral-400 dark:stroke-neutral-500"
          strokeWidth={1}
          strokeDasharray="3 3"
          fill="none"
        />
        <path d={curva} className={trazo} strokeWidth={2.25} strokeLinejoin="round" strokeLinecap="round" fill="none" />
        {puntos.map((m, i) => (
          <circle
            key={i}
            cx={X(m.t)}
            cy={Y(m.x)}
            r={4}
            className={`${relleno} stroke-white dark:stroke-neutral-950`}
            strokeWidth={2}
          />
        ))}
        {hover && Number.isFinite(yHover) && (
          <circle
            cx={X(hover.x)}
            cy={Y(yHover)}
            r={4.5}
            className={`${relleno} stroke-white dark:stroke-neutral-950`}
            strokeWidth={2}
          />
        )}
        <Reglas x={ejeX} y={ejeY} alto={alto} bandaIzquierda={bandaIzquierda} />
      </>
    )
  }

  /** Value of the independent variable under the pointer, if it lands on the plotted interval. */
  function xBajoPuntero(clientX: number): number | null {
    const svg = svgRef.current
    const v = vistaRef.current
    if (!svg || !v) return null
    const rect = svg.getBoundingClientRect()
    const X = ((clientX - rect.left) / rect.width) * ANCHO
    if (X < bandaIzquierda) return null
    const x = v.cx + (X - ANCHO / 2) / v.sx
    return x >= dLo && x <= dHi ? x : null
  }

  const yHover = hover ? fn(hover.x) : NaN
  const tooltipALaIzquierda = hover ? hover.left > hover.ancho * 0.6 : false

  return (
    <div>
      <div className={`${TITULO_EJE} mb-1`} style={{ paddingLeft: `${(100 * bandaIzquierda) / ANCHO}%` }}>
        <span className="-ml-[0.5em]">
          <InlineMath math={`${ySymbol}\\ (${yUnit})`} />
        </span>
      </div>
      <div ref={lienzoRef} className="relative aspect-3/2 sm:aspect-5/2">
        <div className="absolute inset-0 overflow-hidden rounded-md">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${ANCHO} ${alto}`}
            role="img"
            aria-label={`Gráfico de ${ySymbol} en función de ${xSymbol}`}
            className={`absolute inset-0 block h-full w-full select-none ${arrastrando ? 'cursor-grabbing' : 'cursor-grab'}`}
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              if (e.pointerType !== 'mouse' || (e.button !== 0 && e.button !== 2) || !vistaRef.current) return
              e.currentTarget.setPointerCapture(e.pointerId)
              arrastreRef.current = {
                x: e.clientX,
                y: e.clientY,
                vista: vistaRef.current,
                unidadesPorPixel: ANCHO / e.currentTarget.getBoundingClientRect().width,
                movido: false,
              }
              setArrastrando(true)
            }}
            onPointerMove={(e) => {
              const a = arrastreRef.current
              if (a) {
                const dx = e.clientX - a.x
                const dy = e.clientY - a.y
                if (!a.movido && Math.hypot(dx, dy) < UMBRAL_ARRASTRE) return
                a.movido = true
                setHover(null)
                pasarAManual({
                  ...a.vista,
                  cx: a.vista.cx - (dx * a.unidadesPorPixel) / a.vista.sx,
                  cy: a.vista.cy + (dy * a.unidadesPorPixel) / a.vista.sy,
                })
                return
              }
              if (e.pointerType !== 'mouse') return
              const x = xBajoPuntero(e.clientX)
              if (x === null) {
                setHover(null)
                return
              }
              const rect = e.currentTarget.getBoundingClientRect()
              setHover({ x, left: e.clientX - rect.left, top: e.clientY - rect.top, ancho: rect.width })
            }}
            onPointerLeave={() => setHover(null)}
            onPointerUp={() => {
              arrastreRef.current = null
              setArrastrando(false)
            }}
            onPointerCancel={() => {
              arrastreRef.current = null
              setArrastrando(false)
            }}
            onLostPointerCapture={() => {
              arrastreRef.current = null
              setArrastrando(false)
            }}
          >
            {contenido}
          </svg>
        </div>

        {hover && Number.isFinite(yHover) && (
          <div
            className="pointer-events-none absolute z-10 flex flex-col rounded-md border border-neutral-200 bg-white/90 px-2 py-1 text-sm whitespace-nowrap text-neutral-800 shadow-sm backdrop-blur-sm dark:border-neutral-700 dark:bg-neutral-900/90 dark:text-neutral-200"
            style={
              {
                left: hover.left + (tooltipALaIzquierda ? -14 : 14),
                top: hover.top + 14,
                transform: tooltipALaIzquierda ? 'translateX(-100%)' : undefined,
              } as CSSProperties
            }
          >
            <InlineMath math={`${xSymbol} = ${numeroLatex(hover.x, 3)}\\ ${xUnit}`} />
            <InlineMath math={`${ySymbol} = ${numeroLatex(yHover, 4)}\\ ${yUnit}`} />
          </div>
        )}

        {manual && <BotonReencuadrar onClick={reencuadrar} title="Volver a encuadrar el gráfico" />}
      </div>
      {/* Axis titles sit outside the canvas, so they never cover the data: the
          y one above the left ruler, the x one at the end of the bottom ruler. */}
      <div className="flex items-baseline justify-between gap-4">
        <p className={CLASE_AYUDA}>Arrastrá con el mouse para desplazar el gráfico · Ruedita para acercar o alejar</p>
        <span className={`${TITULO_EJE} shrink-0`}>
          <InlineMath math={`${xSymbol}\\ (${xUnit})`} />
        </span>
      </div>
    </div>
  )
}

const TITULO_EJE = 'text-sm text-neutral-700 dark:text-neutral-300'

/** Bounding box of what has to be visible: the curve over its domain and every marker. */
function datosDe(fn: (x: number) => number, dLo: number, dHi: number, markers: PlotPoint[]): Datos {
  const xs = [dLo, dHi, ...markers.map((m) => m.t)].filter(Number.isFinite)
  const ys = markers.map((m) => m.x)
  for (let i = 0; i <= MUESTRAS_ENCUADRE; i++) ys.push(fn(dLo + ((dHi - dLo) * i) / MUESTRAS_ENCUADRE))
  const ysFinitos = ys.filter(Number.isFinite)
  const [xMin, xMax] = ensanchar(Math.min(...xs, Infinity), Math.max(...xs, -Infinity))
  const [yMin, yMax] = ensanchar(Math.min(...ysFinitos, Infinity), Math.max(...ysFinitos, -Infinity))
  return { xMin, xMax, yMin, yMax }
}

/**
 * A range with some width. A single value (a constant function, like the
 * acceleration in MRUV) is shown together with zero, so its sign and size
 * read at a glance; zero itself gets a unit of room around it.
 */
function ensanchar(min: number, max: number): [number, number] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [0, 1]
  if (max - min > 1e-9 * Math.max(1, Math.abs(min), Math.abs(max))) return [min, max]
  const valor = (min + max) / 2
  if (valor === 0) return [-1, 1]
  return [Math.min(0, valor), Math.max(0, valor)]
}

/**
 * The view that fits `datos` in the plotting area (inside the rulers) as
 * large as possible while keeping the grid cells square: each axis's grid
 * step is `niceNumber(CELDA / scale)` (as rendered), so the search picks a
 * pair of 1-2-5 steps and a common cell size consistent with both.
 */
function encuadrar(datos: Datos, alto: number): Vista {
  // The left ruler's width depends on its labels, which depend on the framing:
  // a first pass with the minimum width tells which labels will show.
  const tentativa = encuadrarCon(datos, alto, BANDA_IZQUIERDA)
  const pasoY = niceNumber(CELDA / tentativa.sy, true)
  const etiquetas = marcas(datos.yMin - pasoY, datos.yMax + pasoY, pasoY).map((v) => textoDeMarca(v))
  return encuadrarCon(datos, alto, anchoBandaIzquierda(etiquetas))
}

function encuadrarCon(datos: Datos, alto: number, banda: number): Vista {
  const anchoUtil = Math.max(1, ANCHO - banda - 2 * MARGEN)
  const altoUtil = Math.max(1, alto - BANDA_INFERIOR - 2 * MARGEN)
  const sxMax = anchoUtil / (datos.xMax - datos.xMin)
  const syMax = altoUtil / (datos.yMax - datos.yMin)
  const pasoDe = (s: number) => niceNumber(CELDA / s, true)
  const coincide = (a: number, b: number) => Math.abs(a / b - 1) < 1e-9

  // Any cell between CELDA / 1.4 and CELDA / 0.75 is rendered with exactly the
  // chosen steps whatever their 1-2-5 mantissa (see niceNumber's rounding).
  const celdaMaxima = CELDA / 0.76
  let mejor = { sx: sxMax, sy: syMax, llenado: -1 }
  for (const pasoX of escalera(pasoDe(sxMax))) {
    for (const pasoY of escalera(pasoDe(syMax))) {
      const celda = Math.min(sxMax * pasoX, syMax * pasoY, celdaMaxima)
      const sx = celda / pasoX
      const sy = celda / pasoY
      if (!coincide(pasoDe(sx), pasoX) || !coincide(pasoDe(sy), pasoY)) continue
      const llenado = (sx / sxMax) * (sy / syMax)
      if (llenado > mejor.llenado + 1e-9) mejor = { sx, sy, llenado }
    }
  }
  const { sx, sy } = mejor

  // Center the data in the plotting area, which is offset from the SVG's center by the rulers.
  const centroX = (banda + ANCHO) / 2
  const centroY = (alto - BANDA_INFERIOR) / 2
  return {
    cx: (datos.xMin + datos.xMax) / 2 - (centroX - ANCHO / 2) / sx,
    cy: (datos.yMin + datos.yMax) / 2 + (centroY - alto / 2) / sy,
    sx,
    sy,
  }
}

/** The 1-2-5 steps from one below `paso` to three above it. */
function escalera(paso: number): number[] {
  const siguiente = (p: number) => {
    const exponente = Math.floor(Math.log10(p) + 1e-9)
    const mantisa = Math.round(p / 10 ** exponente)
    return mantisa === 1 ? 2 * 10 ** exponente : mantisa === 2 ? 5 * 10 ** exponente : 10 ** (exponente + 1)
  }
  const anterior = (p: number) => {
    const exponente = Math.floor(Math.log10(p) + 1e-9)
    const mantisa = Math.round(p / 10 ** exponente)
    return mantisa === 1 ? 5 * 10 ** (exponente - 1) : mantisa === 2 ? 10 ** exponente : 2 * 10 ** exponente
  }
  const pasos = [anterior(paso), paso]
  for (let i = 0; i < 3; i++) pasos.push(siguiente(pasos[pasos.length - 1]))
  return pasos
}

/** One smoothing step from `desde` towards `hacia` (scales interpolated in log space). */
function acercar(desde: Vista, hacia: Vista, k: number): Vista {
  return {
    cx: desde.cx + (hacia.cx - desde.cx) * k,
    cy: desde.cy + (hacia.cy - desde.cy) * k,
    sx: desde.sx * (hacia.sx / desde.sx) ** k,
    sy: desde.sy * (hacia.sy / desde.sy) ** k,
  }
}

function casiIguales(a: Vista, b: Vista): boolean {
  return (
    Math.abs(a.cx - b.cx) * b.sx < 0.3 &&
    Math.abs(a.cy - b.cy) * b.sy < 0.3 &&
    Math.abs(a.sx / b.sx - 1) < 1e-3 &&
    Math.abs(a.sy / b.sy - 1) < 1e-3
  )
}
