import { contiene, limitesDe, tramosHorizontales, type Punto } from '../../lib/fluidos/geometria'
import type { EstadoHidrostatico } from '../../lib/fluidos/hidrostatica'
import Arrastrable from './Arrastrable'
import type { ColorFluido } from './coloresFluidos'
import { EtiquetaMath } from './Escena'
import { useEscena } from './contexto'

/**
 * The liquids inside a container: one band per layer, trapped air pockets on
 * top, the free surface (with the usual ▽) and the interfaces between layers.
 * The free surface and every interface can be dragged up and down.
 */
export default function LiquidoDibujo({
  interior,
  estado,
  colores,
  onMoverInterfaz,
}: {
  interior: Punto[]
  estado: EstadoHidrostatico
  /** One color per band, bottom to top. */
  colores: ColorFluido[]
  /** Moves the top of band `indice` (0 = bottom) to height y. */
  onMoverInterfaz?: (indice: number, y: number) => void
}) {
  const { ruta, px, py } = useEscena()
  const { bandas, bolsas, superficie, nivel } = estado
  const enAire = (p: Punto) => bolsas.some((b) => b.aire.some((pieza) => contiene(pieza, p)))
  const colorEn = (y: number) => {
    const i = bandas.findIndex((b) => y >= b.y0 - 1e-9 && y <= b.y1 + 1e-9)
    return colores[Math.max(0, i)]
  }

  // Where each band's top is visible: the free surface for the top band, the
  // interface with the next layer otherwise (minus whatever is under trapped air).
  const tramosDeTope = bandas.map((banda, i) =>
    i === bandas.length - 1
      ? superficie
      : tramosHorizontales(interior, banda.y1 - 1e-9).filter(([x0, x1]) => !enAire([(x0 + x1) / 2, banda.y1])),
  )

  const tramoMayor = superficie.reduce<[number, number] | null>(
    (mayor, t) => (!mayor || t[1] - t[0] > mayor[1] - mayor[0] ? t : mayor),
    null,
  )
  const marca = tramoMayor && { X: px(tramoMayor[0] + 0.75 * (tramoMayor[1] - tramoMayor[0])), Y: py(nivel) }

  return (
    <g>
      {bandas.map((banda, i) =>
        banda.region.length > 2 ? (
          <path key={banda.capa.id} d={ruta(banda.region, true)} className={colores[i]?.relleno} />
        ) : null,
      )}

      {bolsas.map((bolsa, b) => {
        // The label sits just above the middle of the widest piece of the air's surface,
        // which is inside the pocket even when it's a thin wedge under a sloped ceiling.
        const tramo = bolsa.superficie.reduce<[number, number] | null>(
          (m, t) => (!m || t[1] - t[0] > m[1] - m[0] ? t : m),
          null,
        )
        const l = bolsa.aire[0] && limitesDe(bolsa.aire[0])
        const etiqueta = tramo
          ? { x: (tramo[0] + tramo[1]) / 2, y: bolsa.interfaz, dy: 11 }
          : l && { x: (l.xMin + l.xMax) / 2, y: (l.yMin + l.yMax) / 2, dy: 0 }
        return (
          <g key={b}>
            {bolsa.aire.map((pieza, k) => (
              <path
                key={k}
                d={ruta(pieza, true)}
                className="fill-neutral-100 stroke-neutral-400 dark:fill-neutral-800 dark:stroke-neutral-500"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
            ))}
            {bolsa.superficie.map(([x0, x1]) => (
              <path
                key={`${x0}`}
                d={ruta([[x0, bolsa.interfaz], [x1, bolsa.interfaz]])}
                className={colorEn(bolsa.interfaz)?.linea}
                strokeWidth={1.5}
              />
            ))}
            {etiqueta && <EtiquetaMath x={etiqueta.x} y={etiqueta.y} dy={etiqueta.dy} math="\text{aire}" />}
          </g>
        )
      })}

      {tramosDeTope.map((tramos, i) =>
        tramos.map(([x0, x1]) => (
          <path
            key={`${i}-${x0}`}
            d={ruta([[x0, bandas[i].y1], [x1, bandas[i].y1]])}
            className={colores[i]?.linea}
            strokeWidth={1.5}
          />
        )),
      )}

      {marca && bandas.length > 0 && (
        <path
          d={`M${marca.X - 6},${marca.Y - 12}h12l-6,10z M${marca.X - 7},${marca.Y + 4}h14 M${marca.X - 4},${marca.Y + 8}h8`}
          className={`fill-none ${colores[bandas.length - 1]?.linea}`}
          strokeWidth={1.25}
        />
      )}

      {onMoverInterfaz &&
        tramosDeTope.map((tramos, i) => (
          <Arrastrable
            key={`arrastre-${bandas[i].capa.id}`}
            etiqueta={i === bandas.length - 1 ? 'Superficie libre' : `Interfaz entre el líquido ${i + 1} y el ${i + 2}`}
            cursor="vertical"
            posicion={[0, bandas[i].y1]}
            onMover={([, y]) => onMoverInterfaz(i, y)}
          >
            {() => (
              <path
                d={tramos.map(([x0, x1]) => ruta([[x0, bandas[i].y1], [x1, bandas[i].y1]])).join('')}
                stroke="transparent"
                strokeWidth={12}
                pointerEvents="stroke"
                fill="none"
              />
            )}
          </Arrastrable>
        ))}
    </g>
  )
}
