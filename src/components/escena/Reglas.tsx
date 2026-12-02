import type { ReactNode } from 'react'
import { marcas } from './camara'
import { ANCHO_LIENZO, BANDA_INFERIOR, BANDA_IZQUIERDA, TAMANO_ETIQUETA, type EjeRegla } from './lienzo'

/** Grid and rulers drawn on every canvas; see lienzo.ts for the shared measures. */

/** Minor subdivision of a 1-2-5 step: quarters for a 2, fifths otherwise. */
function pasoMenor(paso: number): number {
  const mantisa = Math.round(paso / 10 ** Math.floor(Math.log10(paso)))
  return paso / (mantisa === 2 ? 4 : 5)
}

/** Square-ish grid behind the content, one line per major step of each axis (only vertical lines without `y`). */
export function Cuadricula({ x, y, alto }: { x: EjeRegla; y?: EjeRegla; alto: number }) {
  const d = [
    ...marcas(x.min, x.max, x.paso).map((v) => `M${x.a(v).toFixed(2)},0V${alto}`),
    ...(y ? marcas(y.min, y.max, y.paso).map((v) => `M0,${y.a(v).toFixed(2)}H${ANCHO_LIENZO}`) : []),
  ]
  return <path d={d.join('')} className="stroke-neutral-200 dark:stroke-neutral-800" strokeWidth={1} />
}

/**
 * Rulers hugging the bottom and left edges, graduated in the grid step with
 * minor subdivisions. `esquina` is drawn in the corner where both meet (the
 * scene puts its length unit there). Without `y` only the bottom ruler is
 * drawn (a 1D scene, where height means nothing).
 */
export function Reglas({
  x,
  y,
  alto,
  bandaIzquierda = BANDA_IZQUIERDA,
  esquina,
}: {
  x: EjeRegla
  y?: EjeRegla
  alto: number
  bandaIzquierda?: number
  esquina?: ReactNode
}) {
  const yRegla = alto - BANDA_INFERIOR
  const trazos: string[] = []
  const etiquetas: ReactNode[] = []

  const ejes: [EjeRegla, boolean][] = y ? [[x, true], [y, false]] : [[x, true]]
  for (const [eje, horizontal] of ejes) {
    const esMayor = (v: number) => Math.abs(v / eje.paso - Math.round(v / eje.paso)) < 1e-6
    for (const v of marcas(eje.min, eje.max, pasoMenor(eje.paso))) {
      const P = eje.a(v)
      const mayor = esMayor(v)
      if (horizontal) {
        if (P < bandaIzquierda + 1) continue
        trazos.push(`M${P.toFixed(2)},${yRegla}v${mayor ? 7 : 3.5}`)
        if (mayor && P > bandaIzquierda + 12 && P < ANCHO_LIENZO - 12) {
          etiquetas.push(
            <text key={`x${v}`} x={P} y={alto - 4} textAnchor="middle" fontSize={TAMANO_ETIQUETA} className="fill-current">
              {eje.texto(v)}
            </text>,
          )
        }
      } else {
        if (P > yRegla - 1) continue
        trazos.push(`M${bandaIzquierda},${P.toFixed(2)}h${mayor ? -7 : -3.5}`)
        if (mayor && P > 8 && P < yRegla - 8) {
          etiquetas.push(
            <text
              key={`y${v}`}
              x={bandaIzquierda - 9}
              y={P + 3.5}
              textAnchor="end"
              fontSize={TAMANO_ETIQUETA}
              className="fill-current"
            >
              {eje.texto(v)}
            </text>,
          )
        }
      }
    }
  }

  const fondo = 'fill-white/90 dark:fill-neutral-950/90'
  return (
    <g className="pointer-events-none text-neutral-500 dark:text-neutral-400">
      <rect x={0} y={yRegla} width={ANCHO_LIENZO} height={BANDA_INFERIOR} className={fondo} />
      {y && <rect x={0} y={0} width={bandaIzquierda} height={yRegla} className={fondo} />}
      <path
        d={y ? `M${bandaIzquierda},0V${yRegla}H${ANCHO_LIENZO}` : `M0,${yRegla}H${ANCHO_LIENZO}`}
        className="stroke-neutral-300 dark:stroke-neutral-700"
        fill="none"
        strokeWidth={1}
      />
      <path d={trazos.join('')} className="stroke-current" strokeWidth={1} />
      {etiquetas}
      {esquina && (
        <foreignObject x={0} y={yRegla} width={bandaIzquierda} height={BANDA_INFERIOR}>
          <div className="flex h-full w-full items-center justify-center text-xs text-neutral-600 dark:text-neutral-300">
            {esquina}
          </div>
        </foreignObject>
      )}
    </g>
  )
}
