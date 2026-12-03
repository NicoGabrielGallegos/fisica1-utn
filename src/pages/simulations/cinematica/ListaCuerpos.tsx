import type { ColorCuerpo } from '../../../components/escena/coloresCuerpos'

export interface CuerpoEnLista {
  id: string
  nombre: string
  colores: ColorCuerpo
  /** Why it can't be simulated yet ("faltan datos"…), or null. */
  estado: string | null
}

/** The bodies of a kinematics simulation, for the scene's side panel: select, remove, add. */
export default function ListaCuerpos({
  cuerpos,
  seleccionadoId,
  puedeAgregar,
  onSeleccionar,
  onQuitar,
  onAgregar,
}: {
  cuerpos: CuerpoEnLista[]
  seleccionadoId: string
  puedeAgregar: boolean
  onSeleccionar: (id: string) => void
  onQuitar: (id: string) => void
  onAgregar: () => void
}) {
  return (
    <div>
      <p className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Cuerpos</p>
      <div className="mt-2 space-y-1">
        {cuerpos.map((c) => {
          const activo = c.id === seleccionadoId
          return (
            <div
              key={c.id}
              className={`flex items-center gap-2 rounded-md border px-2 py-1.5 text-sm transition ${
                activo
                  ? 'border-sky-400 bg-sky-50 dark:border-sky-600 dark:bg-sky-950/40'
                  : 'border-transparent hover:bg-neutral-100 dark:hover:bg-neutral-800/60'
              }`}
            >
              <button
                type="button"
                onClick={() => onSeleccionar(c.id)}
                aria-pressed={activo}
                className="flex min-w-0 flex-1 items-center gap-2 text-left text-neutral-700 dark:text-neutral-300"
              >
                <span className={`h-3 w-3 shrink-0 rounded-sm ${c.colores.muestra}`} aria-hidden />
                <span className="font-medium">Cuerpo {c.nombre}</span>
                {c.estado && <span className="truncate text-xs text-amber-700 dark:text-amber-400">{c.estado}</span>}
              </button>
              {cuerpos.length > 1 && (
                <button
                  type="button"
                  onClick={() => onQuitar(c.id)}
                  aria-label={`Quitar el cuerpo ${c.nombre}`}
                  title="Quitar este cuerpo"
                  className="rounded px-1 text-neutral-400 transition hover:text-red-600 dark:text-neutral-500 dark:hover:text-red-400"
                >
                  ×
                </button>
              )}
            </div>
          )
        })}
        <button
          type="button"
          onClick={onAgregar}
          disabled={!puedeAgregar}
          className="w-full rounded-md border border-dashed border-neutral-300 px-3 py-1.5 text-sm text-neutral-600 transition hover:border-sky-400 hover:text-sky-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-neutral-600 dark:text-neutral-400 dark:hover:border-sky-500 dark:hover:text-sky-400"
        >
          + Agregar cuerpo
        </button>
      </div>
    </div>
  )
}

/** One tab per body, to pick whose data and steps are shown. */
export function PestaniasCuerpos({
  cuerpos,
  seleccionadoId,
  onSeleccionar,
}: {
  cuerpos: CuerpoEnLista[]
  seleccionadoId: string
  onSeleccionar: (id: string) => void
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {cuerpos.map((c) => (
        <button
          key={c.id}
          type="button"
          aria-pressed={c.id === seleccionadoId}
          onClick={() => onSeleccionar(c.id)}
          className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-sm transition ${
            c.id === seleccionadoId
              ? 'border-sky-600 bg-sky-600 text-white'
              : 'border-neutral-300 text-neutral-700 hover:border-sky-400 dark:border-neutral-600 dark:text-neutral-300'
          }`}
        >
          <span className={`h-2.5 w-2.5 rounded-sm ${c.colores.muestra}`} aria-hidden />
          {c.nombre}
        </button>
      ))}
    </div>
  )
}
