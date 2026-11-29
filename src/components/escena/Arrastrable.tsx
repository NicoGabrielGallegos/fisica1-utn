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
 *   over Ctrl. Toggling Alt re-anchors the movement so nothing jumps.
 */
export default function Arrastrable({
  posicion,
  onMover,
  onDobleClic,
  etiqueta,
  cursor = 'grab',
  children,
}: {
  /** Where the element is now. */
  posicion: Punto
  onMover: (p: Punto) => void
  onDobleClic?: () => void
  /** Accessible name. */
  etiqueta: string
  /** 'grab' for things that move freely, 'vertical' for things that only move up and down. */
  cursor?: 'grab' | 'vertical'
  children: (arrastrando: boolean) => ReactNode
}) {
  const { aMundo, paso } = useEscena()
  const [arrastrando, setArrastrando] = useState(false)
  const arrastre = useRef<Arrastre | null>(null)
  const posicionActual = useRef(posicion)
  useLayoutEffect(() => {
    posicionActual.current = posicion
  })

  function mover(clienteX: number, clienteY: number, mods: Modificadores) {
    const a = arrastre.current
    const puntero = aMundo(clienteX, clienteY)
    if (!a || !puntero) return
    a.cliente = { x: clienteX, y: clienteY }
    if (mods.precision !== a.precision) {
      a.punteroBase = puntero
      a.objetoBase = posicionActual.current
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
    onMover([x, y])
  }

  // Pressing or releasing a modifier updates the position without moving the mouse.
  const alTeclear = useEffectEvent((e: KeyboardEvent) => {
    if (!['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return
    // Keeps Alt from moving focus to the browser's menu while dragging.
    if (e.key === 'Alt') e.preventDefault()
    const cliente = arrastre.current?.cliente
    if (cliente) mover(cliente.x, cliente.y, modificadoresDe(e))
  })

  const soltar = () => {
    arrastre.current = null
    setArrastrando(false)
  }

  useEffect(() => {
    if (!arrastrando) return
    const manejador = (e: KeyboardEvent) => alTeclear(e)
    // If the window loses focus mid-drag (e.g. Alt+Shift opens the OS keyboard
    // switcher), the pointer release never arrives: drop the element where it is.
    const alPerderFoco = () => {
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
  const claseCursor = cursor === 'vertical' ? 'cursor-ns-resize' : arrastrando ? 'cursor-grabbing' : 'cursor-grab'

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
          precision: e.altKey,
          cliente: { x: e.clientX, y: e.clientY },
        }
        setArrastrando(true)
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
