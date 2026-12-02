import Arrastrable from '../../../components/escena/Arrastrable'
import type { ColorCuerpo } from '../../../components/escena/coloresCuerpos'
import { useEscena } from '../../../components/escena/contexto'
import type { Movimiento } from '../../../lib/cinematica/movimiento'
import { ALTURA_PRIMER_CARRIL, SEPARACION_CARRILES } from './pista'

const ANCHO_CUERPO = 26
const ALTO_CUERPO = 18
/** How far above the body's center the acceleration arrow runs, SVG units. */
const ALTURA_FLECHA_A = 17

export interface CuerpoEnPista {
  id: string
  nombre: string
  color: ColorCuerpo
  movimiento: Movimiento
  /** Where each instant falls (x_0, x_1…), to mark them on the lane. */
  instantes: { x: number; etiqueta: string }[]
  /** Whether the starting position is a datum, so its marker can be dragged. */
  inicioArrastrable: boolean
  seleccionado: boolean
}

/** Horizontal arrow from (x, y) with signed length `largo`, all in SVG units. */
function Flecha({ x, y, largo, clase }: { x: number; y: number; largo: number; clase: string }) {
  if (Math.abs(largo) < 4) return null
  const sentido = Math.sign(largo)
  const punta = Math.min(7, Math.abs(largo) * 0.6)
  const fin = x + largo
  return (
    <g className={clase}>
      <path d={`M${x},${y}H${fin - sentido * punta}`} strokeWidth={2.5} strokeLinecap="round" fill="none" />
      <path d={`M${fin},${y}l${-sentido * punta},${-4.5}v9z`} stroke="none" />
    </g>
  )
}

/**
 * The bodies of the 1D simulation on their lanes above the track: the range
 * each one sweeps (faint), the instants where its segments change, its
 * position at time `t` and its velocity (green) and acceleration (red) arrows.
 */
export default function Pista1D({
  cuerpos,
  t,
  pixelesPorVelocidad,
  pixelesPorAceleracion,
  onMoverInicio,
  onSeleccionar,
}: {
  cuerpos: CuerpoEnPista[]
  t: number
  pixelesPorVelocidad: number
  pixelesPorAceleracion: number
  onMoverInicio: (id: string, x: number) => void
  onSeleccionar: (id: string) => void
}) {
  const { marco, px, py } = useEscena()
  const yPista = py(0)

  return (
    <g>
      <path
        d={`M${px(marco.xMin)},${yPista}H${px(marco.xMax)}`}
        className="stroke-neutral-400 dark:stroke-neutral-500"
        strokeWidth={2}
      />
      {cuerpos.map((c, carril) => {
        const m = c.movimiento
        const Y = yPista - ALTURA_PRIMER_CARRIL - carril * SEPARACION_CARRILES
        const [xMin, xMax] = m.extremos('x')
        const x = m.posicion('x', t)
        const X = px(x)
        const v = m.velocidad('x', t)
        const a = m.aceleracion('x', t)
        const fueraDeTiempo = t < m.t0 || t > m.tf
        const x0 = m.posicion('x', m.t0)
        return (
          <g key={c.id}>
            {/* Lane: the range swept, and a tick at every instant. */}
            <path
              d={`M${px(xMin)},${Y}H${px(xMax)}`}
              className={`${c.color.trazo} opacity-25`}
              strokeWidth={c.seleccionado ? 8 : 6}
              strokeLinecap="round"
            />
            {c.instantes.map((instante, i) => (
              <g key={i} className="text-neutral-500 dark:text-neutral-400">
                <path d={`M${px(instante.x)},${Y + 6}v6`} className="stroke-current" strokeWidth={1.25} />
                <text x={px(instante.x)} y={Y + 22} textAnchor="middle" fontSize={9} className="fill-current">
                  {instante.etiqueta}
                </text>
              </g>
            ))}

            {/* Where it starts: draggable when the starting position is a datum. */}
            {c.inicioArrastrable ? (
              <Arrastrable
                etiqueta={`Posición inicial de ${c.nombre}`}
                posicion={[x0, 0]}
                cursor="horizontal"
                onAgarrar={() => onSeleccionar(c.id)}
                onMover={([nuevo]) => onMoverInicio(c.id, nuevo)}
              >
                {(arrastrando) => (
                  <>
                    <circle cx={px(x0)} cy={Y} r={12} fill="transparent" />
                    <circle
                      cx={px(x0)}
                      cy={Y}
                      r={arrastrando ? 7 : 6}
                      className={`${c.color.trazo} fill-white dark:fill-neutral-950`}
                      strokeWidth={2}
                    />
                  </>
                )}
              </Arrastrable>
            ) : (
              <circle cx={px(x0)} cy={Y} r={5} className={`${c.color.trazo} fill-none`} strokeWidth={1.5} />
            )}

            {/* The body at time t. */}
            <g
              className={`cursor-pointer ${fueraDeTiempo ? 'opacity-40' : ''}`}
              onPointerDown={(e) => {
                e.stopPropagation()
                onSeleccionar(c.id)
              }}
            >
              <rect
                x={X - ANCHO_CUERPO / 2}
                y={Y - ALTO_CUERPO / 2}
                width={ANCHO_CUERPO}
                height={ALTO_CUERPO}
                rx={5}
                className={`${c.color.relleno} ${c.seleccionado ? 'stroke-neutral-900 dark:stroke-white' : 'stroke-white dark:stroke-neutral-950'}`}
                strokeWidth={c.seleccionado ? 2 : 1.5}
              />
              <text x={X} y={Y + 4} textAnchor="middle" fontSize={11} fontWeight={600} className="fill-white">
                {c.nombre}
              </text>
            </g>
            {!fueraDeTiempo && (
              <>
                <Flecha
                  x={X + Math.sign(v) * (ANCHO_CUERPO / 2 + 1)}
                  y={Y}
                  largo={v * pixelesPorVelocidad}
                  clase="fill-green-600 stroke-green-600 dark:fill-green-400 dark:stroke-green-400"
                />
                <Flecha
                  x={X}
                  y={Y - ALTURA_FLECHA_A}
                  largo={a * pixelesPorAceleracion}
                  clase="fill-red-600 stroke-red-600 dark:fill-red-400 dark:stroke-red-400"
                />
              </>
            )}
          </g>
        )
      })}
    </g>
  )
}
