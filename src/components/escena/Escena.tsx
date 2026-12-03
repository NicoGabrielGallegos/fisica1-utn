import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react'
import { InlineMath } from 'react-katex'
import BotonReencuadrar from './BotonReencuadrar'
import {
  acercar,
  ANCHO_MAXIMO,
  ANCHO_MINIMO,
  casiIguales,
  encuadrar,
  marcoDe,
  pasoDeGrilla,
  unidadDeRegla,
  type Anclaje,
  type Vista,
} from './camara'
import { EscenaContext, useEscena, type EscenaApi, type Marco } from './contexto'
import { ANCHO_LIENZO, BANDA_IZQUIERDA, CLASE_AYUDA, textoDeMarca, type EjeRegla } from './lienzo'
import { Cuadricula, Reglas } from './Reglas'

/**
 * Base SVG canvas for every simulation scene (tanks, tubes, bodies…).
 *
 * Children work in world coordinates — metres, y pointing up — and convert
 * with `useEscena()`. The viewBox is a fixed 640 units wide, so stroke widths
 * and label sizes are effectively pixels and scale with the scene. Colors come
 * from Tailwind classes (`fill-*`, `stroke-*`, `dark:`), so dark mode needs no
 * extra work. The grid and rulers come from Reglas.tsx, shared with the
 * function charts so both look alike.
 *
 * The camera frames `contenido` automatically and smoothly (see camara.ts).
 * Dragging with the mouse (left or right button) pans and the wheel zooms;
 * either switches to manual mode until "Reencuadrar" is pressed. Elements that
 * are draggable themselves must stop propagation of their pointerdown so it
 * doesn't start a pan.
 */

const ANCHO = ANCHO_LIENZO
/** Time constant of the camera's smoothing, ms. */
const SUAVIZADO_MS = 90
/** Tallest the scene gets: the screen minus room for the navbar and the hint line (CSS length). */
const ALTO_MAXIMO = 'calc(100dvh - 9rem)'
/** Pixels the mouse must move before a press counts as a pan. */
const UMBRAL_ARRASTRE = 3

interface Arrastre {
  x: number
  y: number
  vista: Vista
  metrosPorPixel: number
  movido: boolean
}

export default function Escena({
  contenido,
  proporcionMinima = 0.6,
  proporcionMaxima = 0.85,
  anclaje = 'abajo',
  soloEjeX = false,
  anchoMaximo = ANCHO_MAXIMO,
  ariaLabel,
  panel,
  superpuesto,
  ayuda,
  onFondo,
  children,
}: {
  /** Region that auto-framing keeps in view, in metres. */
  contenido: Marco
  /**
   * Height / width of the scene on narrow screens, where the panel goes under
   * it. Either way the height never passes ALTO_MAXIMO, so the whole scene
   * fits on screen.
   */
  proporcionMinima?: number
  /**
   * Height / width of the scene next to its panel on wide screens; the panel
   * gets exactly the scene's height and scrolls if its contents are longer.
   */
  proporcionMaxima?: number
  /** Whether auto-framing rests the content on the bottom edge or centers it. */
  anclaje?: Anclaje
  /** Only the horizontal ruler and grid lines: for 1D scenes, where height means nothing. */
  soloEjeX?: boolean
  /** Widest view the wheel can zoom out to, m (scenes of whole roads need more than a tank). */
  anchoMaximo?: number
  ariaLabel: string
  /** Controls shown next to the scene (below it on small screens). */
  panel?: ReactNode
  /**
   * HTML shown over the top-left corner of the drawing (readouts, menus). It
   * isn't clipped by the scene's frame, so popovers can overflow it.
   */
  superpuesto?: ReactNode
  /** Extra hint appended to the line under the scene (e.g. drag shortcuts). */
  ayuda?: string
  /** Click on the scene's background (not on any draggable element), e.g. to deselect. */
  onFondo?: () => void
  children: ReactNode
}) {
  const svgRef = useRef<SVGSVGElement>(null)
  const lienzoRef = useRef<HTMLDivElement>(null)
  // Actual height / width of the drawing area, so the viewBox always fills it.
  const [proporcion, setProporcion] = useState(proporcionMinima)
  const [altoLienzo, setAltoLienzo] = useState(0)
  const [vista, setVista] = useState(() => encuadrar(null, contenido, proporcionMinima, anclaje))
  const [manual, setManual] = useState(false)
  const [arrastrando, setArrastrando] = useState(false)
  const vistaRef = useRef(vista)
  const objetivoRef = useRef(vista)
  const animacionRef = useRef<number | null>(null)
  const arrastreRef = useRef<Arrastre | null>(null)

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
        const k = 1 - Math.exp(-Math.max(0, ahora - anterior) / SUAVIZADO_MS)
        anterior = ahora
        const siguiente = acercar(vistaRef.current, objetivoRef.current, k)
        if (casiIguales(siguiente, objetivoRef.current)) {
          mostrar(objetivoRef.current)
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
      if (width > 0 && height > 0) {
        setProporcion(height / width)
        setAltoLienzo(height)
      }
    }
    medir()
    const observador = new ResizeObserver(medir)
    observador.observe(lienzo)
    return () => observador.disconnect()
  }, [])

  // Auto-framing: follow the content whenever it changes, unless the user took over.
  const { xMin, xMax, yMin, yMax } = contenido
  useEffect(() => {
    if (!manual) animarHacia(encuadrar(objetivoRef.current, { xMin, xMax, yMin, yMax }, proporcion, anclaje))
  }, [xMin, xMax, yMin, yMax, proporcion, anclaje, manual, animarHacia])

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
    animarHacia(encuadrar(null, contenido, proporcion, anclaje))
  }

  // Wheel zoom around the cursor. Registered by hand because React's wheel
  // listener is passive and can't stop the page from scrolling.
  const alRodar = useEffectEvent((e: WheelEvent) => {
    const svg = svgRef.current
    if (!svg) return
    e.preventDefault()
    const rect = svg.getBoundingClientRect()
    const v = vistaRef.current
    const marco = marcoDe(v, proporcion)
    const wx = marco.xMin + ((e.clientX - rect.left) / rect.width) * v.ancho
    const wy = marco.yMax - ((e.clientY - rect.top) / rect.height) * (marco.yMax - marco.yMin)
    const delta = e.deltaY * (e.deltaMode === 1 ? 16 : 1)
    const ancho = Math.min(anchoMaximo, Math.max(ANCHO_MINIMO, v.ancho * Math.exp(delta * 0.0015)))
    const k = ancho / v.ancho
    pasarAManual({ cx: wx - (wx - v.cx) * k, yMin: wy - (wy - v.yMin) * k, ancho })
  })

  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const manejador = (e: WheelEvent) => alRodar(e)
    svg.addEventListener('wheel', manejador, { passive: false })
    return () => svg.removeEventListener('wheel', manejador)
  }, [])

  const marco = marcoDe(vista, proporcion)
  const escala = ANCHO / vista.ancho
  const alto = ANCHO * proporcion
  const px = (x: number) => (x - marco.xMin) * escala
  const py = (y: number) => (marco.yMax - y) * escala
  const paso = pasoDeGrilla(vista.ancho)
  const unidad = unidadDeRegla(paso)
  const ejeX: EjeRegla = { min: marco.xMin, max: marco.xMax, paso, a: px, texto: (v) => textoDeMarca(v, unidad.factor) }
  const ejeY: EjeRegla = { min: marco.yMin, max: marco.yMax, paso, a: py, texto: (v) => textoDeMarca(v, unidad.factor) }
  const api: EscenaApi = {
    marco,
    escala,
    paso,
    px,
    py,
    ruta: (puntos, cerrada = false) =>
      puntos.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${px(x).toFixed(2)},${py(y).toFixed(2)}`).join('') +
      (cerrada ? 'Z' : ''),
    aMundo: (clientX, clientY) => {
      const ctm = svgRef.current?.getScreenCTM()
      if (!ctm) return null
      const p = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse())
      return [marco.xMin + p.x / escala, marco.yMax - p.y / escala]
    },
    fijarCamara: () => pasarAManual(vistaRef.current),
  }

  return (
    <div>
      <div className="flex flex-col rounded-lg border border-neutral-200 lg:flex-row dark:border-neutral-800">
        {/* The scene's height is a share of its own width (cqw: the width of the
            @container around it), capped so the scene fits on screen. It never
            depends on the panel, so it doesn't jump as the panel's contents
            change: on wide screens the panel takes the scene's height and
            scrolls past it; below that the panel goes under the scene. */}
        <div className="@container min-w-0 flex-1">
          <div
            ref={lienzoRef}
            className={`relative h-(--alto) ${panel ? 'lg:h-(--alto-con-panel)' : ''}`}
            style={
              {
                '--alto': `min(${100 * proporcionMinima}cqw, ${ALTO_MAXIMO})`,
                '--alto-con-panel': `min(${100 * proporcionMaxima}cqw, ${ALTO_MAXIMO})`,
              } as CSSProperties
            }
          >
          <div
            className={`absolute inset-0 overflow-hidden ${panel ? 'rounded-t-lg lg:rounded-tr-none lg:rounded-l-lg' : 'rounded-lg'}`}
          >
            <svg
              ref={svgRef}
              viewBox={`0 0 ${ANCHO} ${alto}`}
              role="img"
              aria-label={ariaLabel}
              className={`absolute inset-0 block h-full w-full select-none ${arrastrando ? 'cursor-grabbing' : 'cursor-grab'}`}
              onContextMenu={(e) => e.preventDefault()}
              onPointerDown={(e) => {
                if (e.pointerType !== 'mouse' || (e.button !== 0 && e.button !== 2)) return
                e.currentTarget.setPointerCapture(e.pointerId)
                arrastreRef.current = {
                  x: e.clientX,
                  y: e.clientY,
                  vista: vistaRef.current,
                  metrosPorPixel: vistaRef.current.ancho / e.currentTarget.getBoundingClientRect().width,
                  movido: false,
                }
                setArrastrando(true)
              }}
              onPointerMove={(e) => {
                const a = arrastreRef.current
                if (!a) return
                const dx = e.clientX - a.x
                const dy = e.clientY - a.y
                if (!a.movido && Math.hypot(dx, dy) < UMBRAL_ARRASTRE) return
                a.movido = true
                pasarAManual({
                  ...a.vista,
                  cx: a.vista.cx - dx * a.metrosPorPixel,
                  yMin: a.vista.yMin + dy * a.metrosPorPixel,
                })
              }}
              onPointerUp={() => {
                if (arrastreRef.current && !arrastreRef.current.movido) onFondo?.()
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
              <EscenaContext.Provider value={api}>
                <Cuadricula x={ejeX} y={soloEjeX ? undefined : ejeY} alto={alto} />
                {children}
                <Reglas
                  x={ejeX}
                  y={soloEjeX ? undefined : ejeY}
                  alto={alto}
                  esquina={<InlineMath math={`\\text{${unidad.simbolo}}`} />}
                />
              </EscenaContext.Provider>
            </svg>
          </div>
          {superpuesto && (
            <div className="absolute top-2 z-10" style={{ left: `calc(${(100 * BANDA_IZQUIERDA) / ANCHO}% + 8px)` }}>
              {superpuesto}
            </div>
          )}
          {manual && <BotonReencuadrar onClick={reencuadrar} title="Volver a centrar la cámara y seguir al cuerpo" />}
          </div>
        </div>
        {panel && (
          <div
            className="border-t border-neutral-200 p-4 lg:max-h-(--alto-maximo) lg:w-80 lg:shrink-0 lg:overflow-y-auto lg:border-t-0 lg:border-l dark:border-neutral-800"
            style={{ '--alto-maximo': altoLienzo > 0 ? `${altoLienzo}px` : 'none' } as CSSProperties}
          >
            {panel}
          </div>
        )}
      </div>
      <p className={CLASE_AYUDA}>
        Arrastrá con el mouse para moverte por la escena · Ruedita para acercar o alejar
        {ayuda && ` · ${ayuda}`}
      </p>
    </div>
  )
}

/** Horizontal ground line at y = 0 spanning the whole view. */
export function Suelo() {
  const { marco, ruta } = useEscena()
  return (
    <path
      d={ruta([[marco.xMin, 0], [marco.xMax, 0]])}
      className="stroke-neutral-500 dark:stroke-neutral-400"
      strokeWidth={2}
    />
  )
}

/**
 * A KaTeX label at a world position, nudged by (dx, dy) SVG units (dy positive
 * = up). `ancla` says which side of the text sits on the point: 'centro', or
 * 'izq' (text grows to the right) / 'der' (text grows to the left).
 */
export function EtiquetaMath({
  x,
  y,
  math,
  dx = 0,
  dy = 0,
  ancla = 'centro',
  fondo = false,
}: {
  x: number
  y: number
  math: string
  dx?: number
  dy?: number
  ancla?: 'centro' | 'izq' | 'der'
  /** Translucent background, for labels that may sit over lines or walls. */
  fondo?: boolean
}) {
  const { px, py } = useEscena()
  const ancho = 160
  const alto = 28
  const left = { centro: -ancho / 2, izq: 0, der: -ancho }[ancla]
  const justify = { centro: 'justify-center', izq: 'justify-start', der: 'justify-end' }[ancla]
  return (
    <foreignObject
      x={px(x) + dx + left}
      y={py(y) - dy - alto / 2}
      width={ancho}
      height={alto}
      className="pointer-events-none overflow-visible"
    >
      <div
        className={`flex h-full w-full items-center ${justify} text-sm whitespace-nowrap text-neutral-800 dark:text-neutral-200`}
      >
        <span className={fondo ? 'rounded bg-white/80 px-1 dark:bg-neutral-950/80' : undefined}>
          <InlineMath math={math} />
        </span>
      </div>
    </foreignObject>
  )
}

/**
 * Vertical dimension line from y0 to y1 at world x, shifted `separacion` SVG
 * units to the given side, with end ticks and its label on the outer side.
 */
export function CotaVertical({
  x,
  y0,
  y1,
  math,
  lado,
  separacion = 14,
}: {
  x: number
  y0: number
  y1: number
  math: string
  lado: 'izq' | 'der'
  separacion?: number
}) {
  const { marco, escala, px, py } = useEscena()
  const X = px(x) + (lado === 'der' ? separacion : -separacion)
  const Y0 = py(y0)
  const Y1 = py(y1)
  const d = `M${X},${Y0}V${Y1}M${X - 4},${Y0}h8M${X - 4},${Y1}h8`
  return (
    <>
      <path d={d} className="stroke-neutral-600 dark:stroke-neutral-300" strokeWidth={1.25} fill="none" />
      <EtiquetaMath
        x={marco.xMin + X / escala}
        y={(y0 + y1) / 2}
        math={math}
        ancla={lado === 'der' ? 'izq' : 'der'}
        dx={lado === 'der' ? 6 : -6}
      />
    </>
  )
}
