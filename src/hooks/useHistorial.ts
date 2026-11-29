import { useCallback, useEffect, useRef, useState } from 'react'

/** Changes with the same key closer together than this (ms) count as one step. */
const VENTANA_AGRUPADO = 700
const MAXIMO_PASOS = 100

interface Pila<T> {
  pasado: T[]
  presente: T
  futuro: T[]
}

/**
 * State with undo/redo. Every change carries a key describing what changed
 * (e.g. 'vertice-3', 'punto'); consecutive changes with the same key in quick
 * succession — a drag, a slider being moved, a number being typed — are merged
 * into a single step. Passing `null` as the key always makes a new step.
 *
 * Ctrl+Z (⌘+Z) undoes and Ctrl+Y / Ctrl+Shift+Z redoes, except while typing
 * in a field, where the browser's own undo applies.
 */
export function useHistorial<T>(inicial: T) {
  const [pila, setPila] = useState<Pila<T>>({ pasado: [], presente: inicial, futuro: [] })
  const ultimoCambio = useRef<{ clave: string; tiempo: number } | null>(null)

  const registrar = useCallback((cambio: (anterior: T) => T, clave: string | null) => {
    const ahora = performance.now()
    const previo = ultimoCambio.current
    const agrupar = clave !== null && previo?.clave === clave && ahora - previo.tiempo < VENTANA_AGRUPADO
    ultimoCambio.current = clave === null ? null : { clave, tiempo: ahora }
    setPila((p) => {
      const presente = cambio(p.presente)
      if (agrupar) return { ...p, presente }
      return { pasado: [...p.pasado, p.presente].slice(-MAXIMO_PASOS), presente, futuro: [] }
    })
  }, [])

  const deshacer = useCallback(() => {
    ultimoCambio.current = null
    setPila((p) =>
      p.pasado.length === 0
        ? p
        : { pasado: p.pasado.slice(0, -1), presente: p.pasado[p.pasado.length - 1], futuro: [p.presente, ...p.futuro] },
    )
  }, [])

  const rehacer = useCallback(() => {
    ultimoCambio.current = null
    setPila((p) =>
      p.futuro.length === 0
        ? p
        : { pasado: [...p.pasado, p.presente], presente: p.futuro[0], futuro: p.futuro.slice(1) },
    )
  }, [])

  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return
      const destino = e.target as HTMLElement | null
      if (destino?.closest('input, textarea, select, [contenteditable="true"]')) return
      const tecla = e.key.toLowerCase()
      if (tecla === 'z' && !e.shiftKey) {
        e.preventDefault()
        deshacer()
      } else if (tecla === 'y' || (tecla === 'z' && e.shiftKey)) {
        e.preventDefault()
        rehacer()
      }
    }
    window.addEventListener('keydown', alTeclear)
    return () => window.removeEventListener('keydown', alTeclear)
  }, [deshacer, rehacer])

  return {
    estado: pila.presente,
    registrar,
    deshacer,
    rehacer,
    puedeDeshacer: pila.pasado.length > 0,
    puedeRehacer: pila.futuro.length > 0,
  }
}
