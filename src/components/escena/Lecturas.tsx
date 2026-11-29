import { useEffect, useRef, useState, type ReactNode } from 'react'
import { InlineMath } from 'react-katex'
import { IconoCandado } from '../iconos'

export interface Lectura {
  id: string
  /** LaTeX of the row, e.g. `m = 2.7\ \text{kg}`. */
  math: string
  /** Plain-text name, for the menu title, tooltip and accessibility. */
  nombre: string
  /** Shows a small padlock next to the value. */
  fija?: boolean
  /** Tailwind background class of a small color swatch before the value (e.g. which liquid). */
  muestra?: string
  /** Draws a divider above this row (to group readouts). */
  separador?: boolean
  /** Contents of the floating menu; without it the row is read-only. */
  editor?: ReactNode
}

/**
 * Readouts over a scene's corner (Escena's `superpuesto`). Clicking an
 * editable row opens a floating menu below the list. It closes on an outside
 * click or Escape.
 */
export default function Lecturas({ lecturas }: { lecturas: Lectura[] }) {
  const [abierta, setAbierta] = useState<string | null>(null)
  const raizRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!abierta) return
    const alTocarFuera = (e: PointerEvent) => {
      if (!raizRef.current?.contains(e.target as Node)) setAbierta(null)
    }
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAbierta(null)
    }
    document.addEventListener('pointerdown', alTocarFuera)
    document.addEventListener('keydown', alTeclear)
    return () => {
      document.removeEventListener('pointerdown', alTocarFuera)
      document.removeEventListener('keydown', alTeclear)
    }
  }, [abierta])

  const lecturaAbierta = lecturas.find((l) => l.id === abierta && l.editor)

  return (
    <div ref={raizRef} className="relative">
      <div className="flex flex-col items-stretch rounded-md border border-neutral-200 bg-white/90 p-1 text-sm shadow-sm backdrop-blur-sm dark:border-neutral-700 dark:bg-neutral-900/90">
        {lecturas.map((l) => {
          const contenido = (
            <>
              <span className="flex items-center gap-1.5">
                {l.muestra && <span className={`h-2.5 w-2.5 shrink-0 rounded-sm ${l.muestra}`} aria-hidden />}
                <InlineMath math={l.math} />
              </span>
              {l.fija && (
                <span className="text-sky-600 dark:text-sky-400" title="Fija">
                  <IconoCandado cerrado className="h-3 w-3" />
                </span>
              )}
            </>
          )
          const clase = 'flex items-center justify-between gap-2 rounded px-2 py-0.5 text-left text-neutral-800 dark:text-neutral-200'
          return (
            <div key={l.id} className={l.separador ? 'mt-1 border-t border-neutral-200 pt-1 dark:border-neutral-700' : ''}>
              {l.editor ? (
                <button
                  type="button"
                  aria-haspopup="dialog"
                  aria-expanded={abierta === l.id}
                  title={`Editar ${l.nombre.toLowerCase()}`}
                  onClick={() => setAbierta(abierta === l.id ? null : l.id)}
                  className={`${clase} w-full transition hover:bg-sky-50 dark:hover:bg-sky-950/60 ${
                    abierta === l.id ? 'bg-sky-50 dark:bg-sky-950/60' : ''
                  }`}
                >
                  {contenido}
                </button>
              ) : (
                <div className={clase}>{contenido}</div>
              )}
            </div>
          )
        })}
      </div>

      {lecturaAbierta && (
        <div
          // Remount per row so a half-typed value never carries over to another one.
          key={lecturaAbierta.id}
          role="dialog"
          aria-label={lecturaAbierta.nombre}
          className="absolute top-full left-0 mt-1 w-64 rounded-md border border-neutral-200 bg-white p-3 shadow-lg dark:border-neutral-700 dark:bg-neutral-900"
        >
          {lecturaAbierta.editor}
        </div>
      )}
    </div>
  )
}
