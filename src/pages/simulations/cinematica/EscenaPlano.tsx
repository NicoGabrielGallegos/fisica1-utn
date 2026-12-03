import type { ReactNode } from 'react'
import Arrastrable from '../../../components/escena/Arrastrable'
import type { ColorCuerpo } from '../../../components/escena/coloresCuerpos'
import { useEscena, type Punto } from '../../../components/escena/contexto'
import type { Movimiento } from '../../../lib/cinematica/movimiento'
import type { Visibles } from './comun'

const RADIO_CUERPO = 9
/** Samples per segment when drawing a trajectory. */
const MUESTRAS = 48
/**
 * Velocity arrows are drawn to the scene's scale: each one ends where the
 * body would be 1 s later at that velocity, so 1 m/s is 1 m on the rulers and
 * a launch arrow from the origin that ends at (10, 20) is v₀ = (10, 20) m/s.
 */
const SEGUNDOS_FLECHA = 1

const CLASE_V = 'fill-green-600 stroke-green-600 dark:fill-green-400 dark:stroke-green-400'
const CLASE_A = 'fill-red-600 stroke-red-600 dark:fill-red-400 dark:stroke-red-400'
const CLASE_TEXTO_V = 'fill-green-700 dark:fill-green-300'

export interface CuerpoEnPlano {
  id: string
  nombre: string
  color: ColorCuerpo
  movimiento: Movimiento
  /** Where each instant falls, with its label (t₀, t₁…); instants at the same spot come merged. */
  instantes: { punto: Punto; etiqueta: string }[]
  /** Whether x₀ and y₀ are data, so the starting point (or the body itself) can be dragged. */
  inicioArrastrable: boolean
  /** Whether v₀ₓ / v₀ᵧ are data: the tip of the launch arrow can be dragged when both are, each component when it is. */
  v0xDato: boolean
  v0yDato: boolean
  /** Texts next to the launch arrow (speed and angle) and its components, already in the chosen units. */
  etiquetaV0: string
  etiquetaV0x: string
  etiquetaV0y: string
  /** Which arrows to draw. */
  ver: Omit<Visibles, 'destacados' | 'extremos'>
  /** Points marked from the path's panel, with their label (coordinates). */
  destacados: { punto: Punto; texto: string }[]
  /** Local maxima and minima of the height, if shown: dots whose label (coordinates) appears on hover. */
  extremos: { punto: Punto; texto: string; tipo: 'maximo' | 'minimo' }[]
  /** Thicker path: it's the body whose data is shown below. */
  seleccionado: boolean
  /** What of it is open in the side panel, to highlight it. */
  resaltado: 'cuerpo' | 'recorrido' | null
}

/** Arrow from (x, y) along (dx, dy), all in SVG units but with dy pointing up. */
function Vector({
  x,
  y,
  dx,
  dy,
  clase,
  grosor = 2.5,
  punteado = false,
}: {
  x: number
  y: number
  dx: number
  dy: number
  clase: string
  grosor?: number
  punteado?: boolean
}) {
  const largo = Math.hypot(dx, dy)
  if (largo < 4) return null
  const ux = dx / largo
  const uy = -dy / largo
  const punta = Math.min(punteado ? 8 : 11, largo * 0.6)
  const ancho = punteado ? 4.5 : 6
  const fx = x + dx
  const fy = y - dy
  const bx = fx - ux * punta
  const by = fy - uy * punta
  return (
    <g className={clase}>
      <path
        d={`M${x},${y}L${bx},${by}`}
        strokeWidth={grosor}
        strokeLinecap="round"
        strokeDasharray={punteado ? '3 3' : undefined}
        fill="none"
      />
      <path d={`M${fx},${fy}L${bx - uy * ancho},${by + ux * ancho}L${bx + uy * ancho},${by - ux * ancho}Z`} stroke="none" />
    </g>
  )
}

/** A small round handle at a world point, for the tips of the launch arrow and its components. */
function Manija({
  punto,
  etiqueta,
  cursor,
  radio = 3.5,
  onAgarrar,
  onMover,
}: {
  punto: Punto
  etiqueta: string
  cursor?: 'grab' | 'horizontal' | 'vertical'
  radio?: number
  onAgarrar: () => void
  onMover: (p: Punto) => void
}) {
  const { px, py } = useEscena()
  return (
    <Arrastrable etiqueta={etiqueta} posicion={punto} cursor={cursor} onAgarrar={onAgarrar} onMover={onMover}>
      {(arrastrando) => (
        <>
          {/* A wider invisible ring, so the small handle is still easy to grab. */}
          <circle cx={px(punto[0])} cy={py(punto[1])} r={10} fill="transparent" />
          <circle
            cx={px(punto[0])}
            cy={py(punto[1])}
            r={arrastrando ? radio + 1 : radio}
            className="fill-white stroke-green-600 dark:fill-neutral-950 dark:stroke-green-400"
            strokeWidth={1.5}
          />
        </>
      )}
    </Arrastrable>
  )
}

/** Points of a body's path between two times, segment by segment. */
function trayectoria(m: Movimiento, desde: number, hasta: number): Punto[] {
  const puntos: Punto[] = []
  for (const tramo of m.tramos) {
    const a = Math.max(tramo.t0, desde)
    const b = Math.min(tramo.tf, hasta)
    if (b <= a) continue
    const { x, y } = tramo.ejes as Required<typeof tramo.ejes>
    for (let i = 0; i <= MUESTRAS; i++) {
      const s = a - tramo.t0 + ((b - a) * i) / MUESTRAS
      puntos.push([x.x0 + x.v0 * s + 0.5 * x.a * s * s, y.x0 + y.v0 * s + 0.5 * y.a * s * s])
    }
  }
  return puntos
}

/**
 * The bodies of the vertical-plane simulation, seen from the side: the ground
 * at y = 0, each body's whole path (faint) and the part already travelled,
 * the points where its segments change, the body at time `t` with its
 * velocity (green, with dashed components if asked) and acceleration (red),
 * and the launch arrow v₀, whose tip (and components, when shown) can be
 * dragged. Each body's panel says which arrows to draw. Touching a body or
 * its path opens its panel; points marked there are drawn with their
 * coordinates and dashed lines to the ground and to the left ruler.
 *
 * Everything is drawn in layers across all bodies, so no body's arrows cover
 * another body: paths, then arrows (acceleration under velocity), then the
 * bodies, then the handles. Dragging the body moves the whole motion (its
 * starting point), so the start can be moved even while the body sits on it.
 * Dragging anything stops the camera from following the motion: otherwise,
 * near an edge, the camera would chase the motion while the motion chases the
 * mouse.
 */
export default function EscenaPlano({
  cuerpos,
  t,
  onMoverInicio,
  onMoverVelocidad,
  onMoverComponente,
  onSeleccionar,
  onTocarRecorrido,
}: {
  cuerpos: CuerpoEnPlano[]
  t: number
  onMoverInicio: (id: string, p: Punto) => void
  onMoverVelocidad: (id: string, v: Punto) => void
  onMoverComponente: (id: string, componente: 'vx' | 'vy', valor: number) => void
  /** Touching a body (or grabbing anything of it). */
  onSeleccionar: (id: string) => void
  onTocarRecorrido: (id: string) => void
}) {
  const { marco, escala, paso, px, py, ruta, fijarCamara } = useEscena()
  /** SVG units per (m/s) of the velocity arrows. */
  const pixelesPorVelocidad = SEGUNDOS_FLECHA * escala
  /** SVG units per (m/s²): also to the rulers' scale, a·(1 s)² long (1 m/s² ↔ 1 m). */
  const pixelesPorAceleracion = SEGUNDOS_FLECHA * SEGUNDOS_FLECHA * escala
  /**
   * Dragged values snap to a twentieth of the grid step on screen: fine
   * enough to place things, and a click that jiggles a pixel leaves a round
   * value (x₀ = 0) as it was.
   */
  const resolucion = paso / 20
  const redondear = (v: number) => Math.round(v / resolucion) * resolucion
  const redondearPunto = ([x, y]: Punto): Punto => [redondear(x), redondear(y)]
  /** The camera stops following only once something actually moves, not on a click that just selects. */
  const alArrastrar =
    <T,>(mover: (p: Punto) => T) =>
    (p: Punto) => {
      fijarCamara()
      mover(p)
    }

  const datos = cuerpos.map((c) => {
    const m = c.movimiento
    const inicio: Punto = [m.posicion('x', m.t0), m.posicion('y', m.t0)]
    const v0: Punto = [m.velocidad('x', m.t0), m.velocidad('y', m.t0)]
    const ahora: Punto = [m.posicion('x', t), m.posicion('y', t)]
    const puntaV0: Punto = [inicio[0] + v0[0] * SEGUNDOS_FLECHA, inicio[1] + v0[1] * SEGUNDOS_FLECHA]
    return {
      c,
      inicio,
      v0,
      ahora,
      v: [m.velocidad('x', t), m.velocidad('y', t)] as Punto,
      a: [m.aceleracion('x', t), m.aceleracion('y', t)] as Punto,
      fueraDeTiempo: t < m.t0 || t > m.tf,
      puntaV0,
      puntaV0x: [puntaV0[0], inicio[1]] as Punto,
      puntaV0y: [inicio[0], puntaV0[1]] as Punto,
      conLanzamiento: c.ver.velocidadInicial,
      componentes: c.ver.componentes,
      agarrar: () => onSeleccionar(c.id),
    }
  })
  type Datos = (typeof datos)[number]
  const capa = (dibujar: (d: Datos) => ReactNode) => datos.map((d) => <g key={d.c.id}>{dibujar(d)}</g>)

  return (
    <g>
      {/* The ground: y = 0, with the region below shaded. */}
      {marco.yMin < 0 && (
        <rect
          x={0}
          y={py(0)}
          width={px(marco.xMax)}
          height={py(marco.yMin) - py(0)}
          className="fill-neutral-200/60 dark:fill-neutral-800/50"
        />
      )}
      <path
        d={ruta([
          [marco.xMin, 0],
          [marco.xMax, 0],
        ])}
        className="stroke-neutral-500 dark:stroke-neutral-400"
        strokeWidth={2}
      />

      {/* Paths: the whole one, faint, and the part travelled up to t; and the instants. */}
      {capa(({ c }) => {
        const completa = ruta(trayectoria(c.movimiento, c.movimiento.t0, c.movimiento.tf))
        return (
        <>
          {/* Selection highlight, violet as in the hydrostatics scenes. */}
          {c.resaltado === 'recorrido' && (
            <path
              d={completa}
              className="stroke-violet-500/40 dark:stroke-violet-400/40"
              strokeWidth={10}
              strokeLinejoin="round"
              strokeLinecap="round"
              fill="none"
            />
          )}
          <path
            d={completa}
            className={`${c.color.trazo} opacity-30`}
            strokeWidth={c.seleccionado ? 3 : 2}
            strokeLinejoin="round"
            fill="none"
          />
          <path
            d={ruta(trayectoria(c.movimiento, c.movimiento.t0, t))}
            className={c.color.trazo}
            strokeWidth={c.seleccionado ? 2.5 : 1.75}
            strokeLinejoin="round"
            fill="none"
          />
          {c.instantes.map(({ punto: [x, y], etiqueta }, i) => (
            <g key={i} className="text-neutral-500 dark:text-neutral-400">
              <circle cx={px(x)} cy={py(y)} r={2.5} className="fill-current" />
              <text x={px(x) + 6} y={py(y) - 6} fontSize={9} className="fill-current">
                {etiqueta}
              </text>
            </g>
          ))}
          {/* Wide and invisible, so the thin path is easy to touch. */}
          <path
            d={completa}
            stroke="transparent"
            strokeWidth={14}
            strokeLinejoin="round"
            fill="none"
            pointerEvents="stroke"
            className="cursor-pointer"
            onPointerDown={(e) => {
              e.stopPropagation()
              onTocarRecorrido(c.id)
            }}
          >
            <title>Recorrido del cuerpo {c.nombre}: tocalo para ver sus puntos</title>
          </path>
        </>
        )
      })}

      {/* Points marked from the path's panel: dashed lines to the ground and to the left ruler, and coordinates. */}
      {capa(({ c }) =>
        c.destacados.map(({ punto: [x, y], texto }) => (
          <g key={texto}>
            <path
              d={`M${px(x)},${py(y)}V${py(0)}M${px(x)},${py(y)}H${px(marco.xMin)}`}
              className={c.color.trazo}
              strokeWidth={1}
              strokeDasharray="4 3"
              opacity={0.7}
            />
            <circle cx={px(x)} cy={py(y)} r={4} className={`${c.color.relleno} stroke-white dark:stroke-neutral-950`} strokeWidth={1.5} />
            {/* Under the point: the instant's own label (t₁…) is above it. */}
            <text
              x={px(x) + 8}
              y={py(y) + 16}
              fontSize={10}
              paintOrder="stroke"
              strokeWidth={3}
              strokeLinejoin="round"
              className="fill-neutral-800 stroke-white dark:fill-neutral-100 dark:stroke-neutral-950"
            >
              {texto}
            </text>
          </g>
        )),
      )}

      {/* Local maxima and minima of the height: just dots, with dashed lines and coordinates while hovered. */}
      {capa(({ c }) =>
        c.extremos.map(({ punto: [x, y], texto, tipo }, i) => (
          <g
            key={i}
            className="group cursor-pointer"
            onPointerDown={(e) => {
              e.stopPropagation()
              onTocarRecorrido(c.id)
            }}
          >
            <path
              d={`M${px(x)},${py(y)}V${py(0)}M${px(x)},${py(y)}H${px(marco.xMin)}`}
              className={`${c.color.trazo} opacity-0 transition-opacity group-hover:opacity-70`}
              strokeWidth={1}
              strokeDasharray="4 3"
              fill="none"
              pointerEvents="none"
            />
            <circle cx={px(x)} cy={py(y)} r={10} fill="transparent" />
            <circle cx={px(x)} cy={py(y)} r={4} className={`${c.color.relleno} stroke-white dark:stroke-neutral-950`} strokeWidth={1.5} />
            <text
              x={px(x) + 10}
              y={tipo === 'maximo' ? py(y) - 10 : py(y) + 18}
              fontSize={10}
              paintOrder="stroke"
              strokeWidth={3}
              strokeLinejoin="round"
              pointerEvents="none"
              className="fill-neutral-800 stroke-white opacity-0 transition-opacity group-hover:opacity-100 dark:fill-neutral-100 dark:stroke-neutral-950"
            >
              {texto}
            </text>
          </g>
        )),
      )}

      {/* Where it starts: draggable when x₀ and y₀ are data. */}
      {capa(({ c, inicio: [x0, y0], agarrar }) =>
        c.inicioArrastrable ? (
          <Arrastrable
            etiqueta={`Posición inicial de ${c.nombre}`}
            posicion={[x0, y0]}
            cursor="mover"
            onAgarrar={agarrar}
            onMover={alArrastrar((p) => onMoverInicio(c.id, redondearPunto(p)))}
          >
            {(arrastrando) => (
              <>
                <circle cx={px(x0)} cy={py(y0)} r={12} fill="transparent" />
                <circle
                  cx={px(x0)}
                  cy={py(y0)}
                  r={arrastrando ? 7 : 6}
                  className={`${c.color.trazo} fill-white dark:fill-neutral-950`}
                  strokeWidth={2}
                />
              </>
            )}
          </Arrastrable>
        ) : (
          <circle cx={px(x0)} cy={py(y0)} r={5} className={`${c.color.trazo} fill-none`} strokeWidth={1.5} />
        ),
      )}

      {/* The launch arrow and, if asked, its components, with their values. */}
      {capa(
        ({ c, inicio: [x0, y0], v0, puntaV0, puntaV0x, puntaV0y, conLanzamiento, componentes }) =>
          conLanzamiento && (
            <>
              {componentes && (
                <>
                  <Vector
                    x={px(x0)}
                    y={py(y0)}
                    dx={v0[0] * pixelesPorVelocidad}
                    dy={0}
                    clase={`${CLASE_V} opacity-60`}
                    grosor={1.5}
                    punteado
                  />
                  <Vector
                    x={px(x0)}
                    y={py(y0)}
                    dx={0}
                    dy={v0[1] * pixelesPorVelocidad}
                    clase={`${CLASE_V} opacity-60`}
                    grosor={1.5}
                    punteado
                  />
                  <text
                    x={px(puntaV0x[0])}
                    y={py(puntaV0x[1]) + 16}
                    textAnchor="middle"
                    fontSize={9}
                    className={CLASE_TEXTO_V}
                  >
                    {c.etiquetaV0x}
                  </text>
                  <text
                    x={px(puntaV0y[0]) - 9}
                    y={py(puntaV0y[1]) + 3}
                    textAnchor="end"
                    fontSize={9}
                    className={CLASE_TEXTO_V}
                  >
                    {c.etiquetaV0y}
                  </text>
                </>
              )}
              <Vector
                x={px(x0)}
                y={py(y0)}
                dx={v0[0] * pixelesPorVelocidad}
                dy={v0[1] * pixelesPorVelocidad}
                clase={`${CLASE_V} opacity-50`}
                grosor={2}
              />
              <text x={px(puntaV0[0]) + 9} y={py(puntaV0[1]) - 9} fontSize={10} className={CLASE_TEXTO_V}>
                {c.etiquetaV0}
              </text>
            </>
          ),
      )}

      {/* Acceleration, then the velocity and its components on top of it. */}
      {capa(
        ({ c, ahora: [x, y], a, fueraDeTiempo }) =>
          !fueraDeTiempo &&
          c.ver.aceleracion && (
            <Vector
              x={px(x)}
              y={py(y)}
              dx={a[0] * pixelesPorAceleracion}
              dy={a[1] * pixelesPorAceleracion}
              clase={CLASE_A}
            />
          ),
      )}
      {capa(
        ({ c, ahora: [x, y], v, fueraDeTiempo, componentes }) =>
          !fueraDeTiempo &&
          c.ver.velocidad && (
            <>
              {componentes && (
                <>
                  <Vector x={px(x)} y={py(y)} dx={v[0] * pixelesPorVelocidad} dy={0} clase={CLASE_V} grosor={1.5} punteado />
                  <Vector x={px(x)} y={py(y)} dx={0} dy={v[1] * pixelesPorVelocidad} clase={CLASE_V} grosor={1.5} punteado />
                </>
              )}
              <Vector x={px(x)} y={py(y)} dx={v[0] * pixelesPorVelocidad} dy={v[1] * pixelesPorVelocidad} clase={CLASE_V} />
            </>
          ),
      )}

      {/* The bodies at time t, over every arrow. Dragging one moves its whole motion. */}
      {capa(({ c, inicio, ahora, fueraDeTiempo, agarrar }) => {
        const [X, Y] = [px(ahora[0]), py(ahora[1])]
        const dibujo = (
          <g className={fueraDeTiempo ? 'opacity-40' : ''}>
            {c.resaltado === 'cuerpo' && (
              <circle
                cx={X}
                cy={Y}
                r={RADIO_CUERPO + 5}
                className="fill-violet-500/15 stroke-violet-500 dark:stroke-violet-400"
                strokeWidth={2}
              />
            )}
            <circle
              cx={X}
              cy={Y}
              r={RADIO_CUERPO}
              className={`${c.color.relleno} stroke-white dark:stroke-neutral-950`}
              strokeWidth={1.5}
            />
            <text x={X} y={Y + 3.5} textAnchor="middle" fontSize={10} fontWeight={600} className="pointer-events-none fill-white">
              {c.nombre}
            </text>
          </g>
        )
        if (!c.inicioArrastrable) {
          return (
            <g
              className="cursor-pointer"
              onPointerDown={(e) => {
                e.stopPropagation()
                onSeleccionar(c.id)
              }}
            >
              {dibujo}
            </g>
          )
        }
        // The body keeps its offset from the start while dragged: the motion moves as a whole.
        const desplazamiento: Punto = [ahora[0] - inicio[0], ahora[1] - inicio[1]]
        return (
          <Arrastrable
            etiqueta={`Cuerpo ${c.nombre}: arrastralo para mover todo su movimiento`}
            posicion={ahora}
            cursor="mover"
            onAgarrar={agarrar}
            onMover={alArrastrar(([x, y]) =>
              onMoverInicio(c.id, redondearPunto([x - desplazamiento[0], y - desplazamiento[1]])),
            )}
          >
            {() => dibujo}
          </Arrastrable>
        )
      })}

      {/* Handles of the launch arrow and its components, over everything else. */}
      {capa(
        ({ c, inicio: [x0, y0], puntaV0, puntaV0x, puntaV0y, conLanzamiento, componentes, agarrar }) =>
          conLanzamiento && (
            <>
              {componentes && c.v0xDato && (
                <Manija
                  punto={puntaV0x}
                  etiqueta={`Componente horizontal de la velocidad inicial de ${c.nombre}`}
                  cursor="horizontal"
                  radio={3}
                  onAgarrar={agarrar}
                  onMover={alArrastrar(([x]) => onMoverComponente(c.id, 'vx', redondear(x - x0) / SEGUNDOS_FLECHA))}
                />
              )}
              {componentes && c.v0yDato && (
                <Manija
                  punto={puntaV0y}
                  etiqueta={`Componente vertical de la velocidad inicial de ${c.nombre}`}
                  cursor="vertical"
                  radio={3}
                  onAgarrar={agarrar}
                  onMover={alArrastrar(([, y]) => onMoverComponente(c.id, 'vy', redondear(y - y0) / SEGUNDOS_FLECHA))}
                />
              )}
              {c.v0xDato && c.v0yDato && (
                <Manija
                  punto={puntaV0}
                  etiqueta={`Velocidad inicial de ${c.nombre}`}
                  onAgarrar={agarrar}
                  onMover={alArrastrar(([x, y]) => {
                    const [dx, dy] = redondearPunto([x - x0, y - y0])
                    onMoverVelocidad(c.id, [dx / SEGUNDOS_FLECHA, dy / SEGUNDOS_FLECHA])
                  })}
                />
              )}
            </>
          ),
      )}
    </g>
  )
}
