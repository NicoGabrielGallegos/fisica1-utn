import { createContext, useContext } from 'react'

export interface Marco {
  xMin: number
  xMax: number
  yMin: number
  yMax: number
}

export type Punto = readonly [number, number]

export interface EscenaApi {
  marco: Marco
  /** SVG units per metre. */
  escala: number
  /** Step of the grid currently shown, m (for snapping). */
  paso: number
  px: (x: number) => number
  py: (y: number) => number
  /** SVG path data for a polyline/polygon given in world coordinates. */
  ruta: (puntos: readonly Punto[], cerrada?: boolean) => string
  /** World coordinates of a pointer event's client position (for dragging). */
  aMundo: (clientX: number, clientY: number) => Punto | null
  /**
   * Stops auto-framing and keeps the current view, as if the user had panned.
   * For drags that change the content itself: otherwise, near an edge, the
   * camera would chase the content while the content chases the mouse.
   */
  fijarCamara: () => void
}

export const EscenaContext = createContext<EscenaApi | null>(null)

/** World ↔ SVG helpers of the enclosing <Escena>. */
export function useEscena(): EscenaApi {
  const api = useContext(EscenaContext)
  if (!api) throw new Error('useEscena must be used inside <Escena>')
  return api
}
