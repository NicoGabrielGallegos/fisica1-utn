import { puntoMasCercanoEnBorde, type Punto } from '../../lib/fluidos/geometria'
import type { Recipiente } from '../../lib/fluidos/recipientes'
import Arrastrable from './Arrastrable'
import { useEscena } from './contexto'

/**
 * A container's walls. In edit mode every vertex gets a handle that can be
 * dragged; double-clicking a wall adds a vertex there, and double-clicking a
 * vertex removes it (except the rims, which are the ends of the opening).
 */
export default function RecipienteDibujo({
  recipiente,
  editando = false,
  onMoverVertice,
  onAgregarVertice,
  onQuitarVertice,
}: {
  recipiente: Recipiente
  editando?: boolean
  onMoverVertice?: (indice: number, p: Punto) => void
  /** Adds a vertex at `p` on wall segment `segmento` (between vertices segmento and segmento + 1). */
  onAgregarVertice?: (segmento: number, p: Punto) => void
  onQuitarVertice?: (indice: number) => void
}) {
  const { ruta, px, py, aMundo } = useEscena()
  const { paredes } = recipiente
  const ultimo = paredes.length - 1

  return (
    <g>
      <path
        d={ruta(paredes)}
        className="fill-none stroke-neutral-700 dark:stroke-neutral-300"
        strokeWidth={4}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {editando &&
        paredes.slice(0, -1).map((a, i) => (
          <path
            key={`pared-${i}`}
            d={ruta([a, paredes[i + 1]])}
            stroke="transparent"
            strokeWidth={14}
            pointerEvents="stroke"
            className="cursor-copy"
            // Without this the scene captures the pointer to pan, and the double click goes to it instead.
            onPointerDown={(e) => e.stopPropagation()}
            onDoubleClick={(e) => {
              const p = aMundo(e.clientX, e.clientY)
              if (p) onAgregarVertice?.(i, puntoMasCercanoEnBorde([a, paredes[i + 1]], p))
            }}
          />
        ))}
      {editando &&
        paredes.map(([x, y], i) => {
          const borde = i === 0 || i === ultimo
          return (
            <Arrastrable
              key={i}
              etiqueta={`Vértice ${i + 1} del recipiente`}
              posicion={[x, y]}
              onMover={(p) => onMoverVertice?.(i, p)}
              onDobleClic={borde ? undefined : () => onQuitarVertice?.(i)}
            >
              {(arrastrando) => (
                <rect
                  x={px(x) - 6}
                  y={py(y) - 6}
                  width={12}
                  height={12}
                  rx={borde ? 6 : 2}
                  className={`stroke-sky-600 dark:stroke-sky-400 ${
                    arrastrando ? 'fill-sky-200 dark:fill-sky-800' : 'fill-white dark:fill-neutral-900'
                  }`}
                  strokeWidth={2}
                />
              )}
            </Arrastrable>
          )
        })}
    </g>
  )
}
