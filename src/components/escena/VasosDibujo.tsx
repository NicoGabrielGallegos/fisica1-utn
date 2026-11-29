import { tramosHorizontales, type Punto } from '../../lib/fluidos/geometria'
import { regionDeTubo, type SistemaGeometrico, type TuboGeometrico } from '../../lib/fluidos/tubos'
import type { EstadoVasos } from '../../lib/fluidos/vasos'
import Arrastrable from './Arrastrable'
import type { ColorFluido } from './coloresFluidos'
import { useEscena } from './contexto'

export type Seleccion = { tipo: 'base' } | { tipo: 'tubo'; id: string } | null

export type BordeBase = 'izquierda' | 'derecha' | 'abajo'
export type BordeTubo = 'izquierda' | 'derecha' | 'arriba'

/**
 * Communicating vessels: the liquids in the base and in every tube, the free
 * surface of each tube (with ▽, draggable up and down) and the walls, which
 * are every edge of the outline except the tube openings.
 *
 * The base and each tube can be picked: pressing one selects it (violet
 * outline) and drags it in the same gesture — the base moves freely, tubes
 * slide along the base. The selected element gets handles on its edges to
 * resize it.
 */
export default function VasosDibujo({
  sistema,
  estado,
  colorBase,
  colorDeCapa,
  seleccion,
  onSeleccionar,
  onMoverLimite,
  onMoverBase,
  onMoverTubo,
  onBordeBase,
  onBordeTubo,
  onAgarrar,
  onSoltar,
}: {
  sistema: SistemaGeometrico
  estado: EstadoVasos
  colorBase: ColorFluido
  colorDeCapa: (id: string, rho: number) => ColorFluido
  seleccion: Seleccion
  onSeleccionar: (seleccion: Seleccion) => void
  /**
   * Drags the top of stretch `tramo` of tube `indice` (an interface between
   * liquids, or the free surface for the last one) to height y.
   */
  onMoverLimite: (indice: number, tramo: number, y: number) => void
  /** Moves the base's bottom-left corner to p. */
  onMoverBase: (p: Punto) => void
  /** Moves a tube's center to world x. */
  onMoverTubo: (id: string, x: number) => void
  /** `simetrico`: Alt is held, so the opposite edge mirrors this one. */
  onBordeBase: (borde: BordeBase, p: Punto, simetrico: boolean) => void
  onBordeTubo: (id: string, borde: BordeTubo, p: Punto, simetrico: boolean) => void
  /** Any geometry drag starting and ending (e.g. to hold the camera still meanwhile). */
  onAgarrar: () => void
  onSoltar: () => void
}) {
  const { ruta, px, py } = useEscena()
  const { base } = sistema
  const rectanguloBase: Punto[] = [
    [base.xMin, base.yMin],
    [base.xMax, base.yMin],
    [base.xMax, base.techo],
    [base.xMin, base.techo],
  ]
  const colorDe = (capaId: string | null, rho: number) => (capaId ? colorDeCapa(capaId, rho) : colorBase)

  const paredes = sistema.contorno
    .map((a, i) => {
      if (sistema.aberturas.includes(i)) return ''
      const b = sistema.contorno[(i + 1) % sistema.contorno.length]
      return ruta([a, b])
    })
    .join('')

  const tuboSeleccionado =
    seleccion?.tipo === 'tubo' ? sistema.tubos.find((t) => t.tubo.id === seleccion.id) : undefined

  /** Small square handle on an edge. */
  const agarradera = (
    clave: string,
    p: Punto,
    cursor: 'horizontal' | 'vertical',
    etiqueta: string,
    onMover: (q: Punto, simetrico: boolean) => void,
  ) => (
    <Arrastrable
      key={clave}
      etiqueta={etiqueta}
      cursor={cursor}
      posicion={p}
      altEsPrecision={false}
      onMover={(q, { alt }) => onMover(q, alt)}
      onAgarrar={onAgarrar}
      onSoltar={onSoltar}
    >
      {() => (
        <rect
          x={px(p[0]) - 5}
          y={py(p[1]) - 5}
          width={10}
          height={10}
          rx={2}
          className="fill-white stroke-violet-500 dark:fill-neutral-900 dark:stroke-violet-400"
          strokeWidth={2}
        />
      )}
    </Arrastrable>
  )

  const centroDe = (t: TuboGeometrico) => (t.izquierda[0][0] + t.derecha[0][0]) / 2

  return (
    <g>
      {/* Liquids */}
      <path d={ruta(rectanguloBase, true)} className={colorBase.relleno} />
      {estado.columnas.map((columna) =>
        columna.tramos.map((tramo, j) => {
          const region = regionDeTubo(columna.tubo, tramo.y0, tramo.y1)
          return region.length > 2 ? (
            <path
              key={`${columna.tubo.tubo.id}-${j}`}
              d={ruta(region, true)}
              className={colorDe(tramo.capa?.id ?? null, tramo.rho).relleno}
            />
          ) : null
        }),
      )}

      {/* Selection highlight */}
      {seleccion?.tipo === 'base' && (
        <path
          d={ruta(rectanguloBase, true)}
          className="fill-violet-500/10 stroke-violet-500 dark:stroke-violet-400"
          strokeWidth={2}
        />
      )}
      {tuboSeleccionado && (
        <path
          d={ruta(tuboSeleccionado.poligono, true)}
          className="fill-violet-500/10 stroke-violet-500 dark:stroke-violet-400"
          strokeWidth={2}
        />
      )}

      {/* Walls */}
      <path
        d={paredes}
        className="fill-none stroke-neutral-700 dark:stroke-neutral-300"
        strokeWidth={4}
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      {/* Picking: the base and each tube, walls included */}
      <Arrastrable
        etiqueta="Base"
        cursor="mover"
        posicion={[base.xMin, base.yMin]}
        onMover={onMoverBase}
        onAgarrar={() => {
          onSeleccionar({ tipo: 'base' })
          onAgarrar()
        }}
        onSoltar={onSoltar}
      >
        {() => (
          <path
            d={ruta(rectanguloBase, true)}
            fill="transparent"
            stroke="transparent"
            strokeWidth={10}
            pointerEvents="all"
          />
        )}
      </Arrastrable>
      {sistema.tubos.map((t, k) => (
        <Arrastrable
          key={`elegir-${t.tubo.id}`}
          etiqueta={`Tubo ${k + 1}`}
          cursor="mover"
          posicion={[centroDe(t), base.techo]}
          onMover={([x]) => onMoverTubo(t.tubo.id, x)}
          onAgarrar={() => {
            onSeleccionar({ tipo: 'tubo', id: t.tubo.id })
            onAgarrar()
          }}
          onSoltar={onSoltar}
        >
          {() => (
            <path
              d={ruta(t.poligono, true)}
              fill="transparent"
              stroke="transparent"
              strokeWidth={10}
              pointerEvents="all"
            />
          )}
        </Arrastrable>
      ))}

      {/* Free surfaces and interfaces, above the picking areas so they stay draggable */}
      {estado.columnas.map((columna, k) => {
        const tramoSuperior = columna.tramos[columna.tramos.length - 1]
        const color = colorDe(tramoSuperior.capa?.id ?? null, tramoSuperior.rho)
        const superficie = tramosHorizontales(columna.tubo.poligono, columna.tope - 1e-9)
        const interfaces = columna.tramos.slice(1).map((tramo) => ({
          y: tramo.y0,
          color: colorDe(tramo.capa?.id ?? null, tramo.rho),
          tramos: tramosHorizontales(columna.tubo.poligono, tramo.y0),
        }))
        const mayor = superficie.reduce<[number, number] | null>(
          (m, t) => (!m || t[1] - t[0] > m[1] - m[0] ? t : m),
          null,
        )
        const marca = mayor && { X: px((mayor[0] + mayor[1]) / 2), Y: py(columna.tope) }
        return (
          <g key={columna.tubo.tubo.id}>
            {interfaces.map(({ y, color: c, tramos }) =>
              tramos.map(([x0, x1]) => (
                <path key={`${y}-${x0}`} d={ruta([[x0, y], [x1, y]])} className={c.linea} strokeWidth={1.25} />
              )),
            )}
            {superficie.map(([x0, x1]) => (
              <path
                key={x0}
                d={ruta([[x0, columna.tope], [x1, columna.tope]])}
                className={color.linea}
                strokeWidth={1.5}
              />
            ))}
            {marca && (
              <path
                d={`M${marca.X - 5},${marca.Y - 11}h10l-5,9z M${marca.X - 6},${marca.Y + 4}h12 M${marca.X - 3},${marca.Y + 8}h6`}
                className={`pointer-events-none fill-none ${color.linea}`}
                strokeWidth={1.25}
              />
            )}
            {columna.tramos.map((tramo, j) => {
              const esSuperficie = j === columna.tramos.length - 1
              const tramos = esSuperficie ? superficie : tramosHorizontales(columna.tubo.poligono, tramo.y1)
              return (
                <Arrastrable
                  key={`limite-${j}`}
                  etiqueta={esSuperficie ? `Superficie del tubo ${k + 1}` : `Interfaz ${j + 1} del tubo ${k + 1}`}
                  cursor="vertical"
                  posicion={[0, tramo.y1]}
                  onMover={([, y]) => onMoverLimite(k, j, y)}
                >
                  {() => (
                    <path
                      d={tramos.map(([x0, x1]) => ruta([[x0, tramo.y1], [x1, tramo.y1]])).join('')}
                      stroke="transparent"
                      strokeWidth={12}
                      pointerEvents="stroke"
                      fill="none"
                    />
                  )}
                </Arrastrable>
              )
            })}
          </g>
        )
      })}

      {/* Resize handles of the selected element */}
      {seleccion?.tipo === 'base' && [
        agarradera('base-izq', [base.xMin, (base.yMin + base.techo) / 2], 'horizontal', 'Borde izquierdo de la base', (p, simetrico) =>
          onBordeBase('izquierda', p, simetrico),
        ),
        agarradera('base-der', [base.xMax, (base.yMin + base.techo) / 2], 'horizontal', 'Borde derecho de la base', (p, simetrico) =>
          onBordeBase('derecha', p, simetrico),
        ),
        agarradera('base-abajo', [(base.xMin + base.xMax) / 2, base.yMin], 'vertical', 'Borde inferior de la base', (p, simetrico) =>
          onBordeBase('abajo', p, simetrico),
        ),
      ]}
      {tuboSeleccionado &&
        (() => {
          const { tubo } = tuboSeleccionado
          const cx = centroDe(tuboSeleccionado)
          // Side handles on the straight stretch every shape has right above the base.
          const yLado = base.techo + Math.min(0.08 * tubo.alto, 0.03)
          return [
            agarradera('tubo-izq', [cx - tubo.ancho / 2, yLado], 'horizontal', 'Ancho del tubo (izquierda)', (p, simetrico) =>
              onBordeTubo(tubo.id, 'izquierda', p, simetrico),
            ),
            agarradera('tubo-der', [cx + tubo.ancho / 2, yLado], 'horizontal', 'Ancho del tubo (derecha)', (p, simetrico) =>
              onBordeTubo(tubo.id, 'derecha', p, simetrico),
            ),
            agarradera('tubo-arriba', [cx, tuboSeleccionado.tope], 'vertical', 'Alto del tubo', (p, simetrico) =>
              onBordeTubo(tubo.id, 'arriba', p, simetrico),
            ),
          ]
        })()}
    </g>
  )
}
