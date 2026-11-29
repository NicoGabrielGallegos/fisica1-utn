import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useEscena, type Punto } from './contexto'

/** How much slower things move while Alt is held. */
const FACTOR_PRECISION = 0.2

interface Modificadores {
  /** Shift: move along one axis only, whichever the mouse is moving along the most. */
  unEje: boolean
  /** Ctrl (⌘ on Mac): snap to the grid on screen. */
  grilla: boolean
  /** Alt: move slower than the mouse, for precision. Wins over Ctrl. */
  precision: boolean
}

interface Arrastre {
  /** Pointer and element positions the movement is measured from. */
  punteroBase: Punto
  objetoBase: Punto
  /** Where the drag started, to go back to when Alt is let go. */
  punteroInicial: Punto
  objetoInicial: Punto
  precision: boolean
  /** Last pointer position, to recompute when only a modifier key changes. */
  cliente: { x: number; y: number }
}

function modificadoresDe(e: { shiftKey: boolean; ctrlKey: boolean; metaKey: boolean; altKey: boolean }): Modificadores {
  return { unEje: e.shiftKey, grilla: e.ctrlKey || e.metaKey, precision: e.altKey }
}

/**
 * Wraps scene elements so they can be dragged. It stops the pointer from
 * reaching the scene (which would pan the camera) and reports the wanted
 * position in world coordinates; the owner may correct it (e.g. to the nearest
 * valid spot).
 *
 * The element follows the mouse's *displacement* since it was grabbed, so it
 * doesn't jump to the cursor. While dragging:
 * - Shift keeps it on one axis (the one the mouse moved along the most).
 * - Ctrl snaps it to the grid on screen; with Shift, only along that axis.
 * - Alt moves it slower, for precision. It can combine with Shift, and wins
 *   over Ctrl. Pressing Alt mid-drag slows the element down from where it
 *   is; letting go of it undoes its effect, as if it had never been pressed
 *   (the element goes back under the mouse). To keep a precise adjustment,
 *   release the mouse button before Alt.
 */
export default function Arrastrable({
  posicion,
  onMover,
  onDobleClic,
  onAgarrar,
  onSoltar,
  etiqueta,
  cursor = 'grab',
  altEsPrecision = true,
  children,
}: {
  /** Where the element is now. */
  posicion: Punto
  /** The wanted position, and whether Alt is held (for handles that give Alt another meaning). */
  onMover: (p: Punto, teclas: { alt: boolean }) => void
  onDobleClic?: () => void
  /** Called when the element is grabbed (e.g. to select it). */
  onAgarrar?: () => void
  /** Called when the drag ends, however it ends. */
  onSoltar?: () => void
  /** Accessible name. */
  etiqueta: string
  /**
   * 'grab' for things that move freely, 'mover' for objects being placed,
   * 'vertical' / 'horizontal' for things that only move along one axis.
   */
  cursor?: 'grab' | 'mover' | 'vertical' | 'horizontal'
  /**
   * Whether Alt slows the movement down for precision (the default). Handles
   * that use Alt for something else (e.g. resizing symmetrically) turn it off.
   */
  altEsPrecision?: boolean
  children: (arrastrando: boolean) => ReactNode
}) {
  const { aMundo, paso } = useEscena()
  const [arrastrando, setArrastrando] = useState(false)
  const arrastre = useRef<Arrastre | null>(null)
  const posicionActual = useRef(posicion)
  useLayoutEffect(() => {
    posicionActual.current = posicion
  })

  function mover(clienteX: number, clienteY: number, teclas: Modificadores) {
    const a = arrastre.current
    const puntero = aMundo(clienteX, clienteY)
    if (!a || !puntero) return
    const alt = teclas.precision
    const mods = altEsPrecision ? teclas : { ...teclas, precision: false }
    a.cliente = { x: clienteX, y: clienteY }
    if (mods.precision !== a.precision) {
      if (mods.precision) {
        a.punteroBase = puntero
        a.objetoBase = posicionActual.current
      } else {
        a.punteroBase = a.punteroInicial
        a.objetoBase = a.objetoInicial
      }
      a.precision = mods.precision
    }

    const escala = mods.precision ? FACTOR_PRECISION : 1
    let dx = (puntero[0] - a.punteroBase[0]) * escala
    let dy = (puntero[1] - a.punteroBase[1]) * escala
    const eje = mods.unEje ? (Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y') : null
    if (eje === 'x') dy = 0
    if (eje === 'y') dx = 0

    let x = a.objetoBase[0] + dx
    let y = a.objetoBase[1] + dy
    if (mods.grilla && !mods.precision) {
      const ajustar = (v: number) => Math.round(v / paso) * paso
      if (eje !== 'y') x = ajustar(x)
      if (eje !== 'x') y = ajustar(y)
    }
    onMover([x, y], { alt })
  }

  const alSoltarPorFoco = useEffectEvent(() => onSoltar?.())

  // Pressing or releasing a modifier updates the position without moving the mouse.
  const alTeclear = useEffectEvent((e: KeyboardEvent) => {
    if (!['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return
    // Keeps Alt from moving focus to the browser's menu while dragging.
    if (e.key === 'Alt') e.preventDefault()
    const cliente = arrastre.current?.cliente
    if (cliente) mover(cliente.x, cliente.y, modificadoresDe(e))
  })

  const soltar = () => {
    if (arrastre.current) onSoltar?.()
    arrastre.current = null
    setArrastrando(false)
  }

  useEffect(() => {
    if (!arrastrando) return
    const manejador = (e: KeyboardEvent) => alTeclear(e)
    // If the window loses focus mid-drag (e.g. Alt+Shift opens the OS keyboard
    // switcher), the pointer release never arrives: drop the element where it is.
    const alPerderFoco = () => {
      if (arrastre.current) alSoltarPorFoco()
      arrastre.current = null
      setArrastrando(false)
    }
    window.addEventListener('keydown', manejador)
    window.addEventListener('keyup', manejador)
    window.addEventListener('blur', alPerderFoco)
    return () => {
      window.removeEventListener('keydown', manejador)
      window.removeEventListener('keyup', manejador)
      window.removeEventListener('blur', alPerderFoco)
    }
  }, [arrastrando])
  const claseCursor = {
    vertical: 'cursor-ns-resize',
    horizontal: 'cursor-ew-resize',
    mover: 'cursor-move',
    grab: arrastrando ? 'cursor-grabbing' : 'cursor-grab',
  }[cursor]

  return (
    <g
      role="slider"
      aria-label={etiqueta}
      // touch-none: on touch screens, dragging the handle shouldn't scroll the page.
      className={`touch-none ${claseCursor}`}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        const puntero = aMundo(e.clientX, e.clientY)
        if (!puntero) return
        e.stopPropagation()
        e.currentTarget.setPointerCapture(e.pointerId)
        arrastre.current = {
          punteroBase: puntero,
          objetoBase: posicion,
          punteroInicial: puntero,
          objetoInicial: posicion,
          precision: altEsPrecision && e.altKey,
          cliente: { x: e.clientX, y: e.clientY },
        }
        setArrastrando(true)
        onAgarrar?.()
      }}
      onPointerMove={(e) => {
        if (arrastre.current) mover(e.clientX, e.clientY, modificadoresDe(e))
      }}
      onPointerUp={soltar}
      onPointerCancel={soltar}
      onLostPointerCapture={soltar}
      onDoubleClick={(e) => {
        if (!onDobleClic) return
        e.stopPropagation()
        onDobleClic()
      }}
    >
      {children(arrastrando)}
    </g>
  )
}
