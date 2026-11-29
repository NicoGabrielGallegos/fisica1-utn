import type { Solido } from '../../lib/fluidos/solidos'

/**
 * How solids are projected onto the 2D scene. Boxes use a cabinet oblique
 * projection (depth drawn at 45°, halved); round solids draw their circular
 * sections as flattened ellipses.
 */

/** How much of a box's depth is drawn along each axis. */
export const PROFUNDIDAD = 0.5 * Math.SQRT1_2
/** Ellipse height / width for circular sections seen at an angle. */
export const ACHATAMIENTO = 0.3

/** Width and height the drawing of a solid takes up, in metres (used to pick the zoom). */
export function extensionDe({ tipo, dims }: Solido): { ancho: number; alto: number } {
  switch (tipo) {
    case 'esfera':
      return { ancho: 2 * dims.r, alto: 2 * dims.r }
    case 'cubo':
      return { ancho: dims.a * (1 + PROFUNDIDAD), alto: dims.a * (1 + PROFUNDIDAD) }
    case 'prisma':
      return { ancho: dims.a + dims.b * PROFUNDIDAD, alto: dims.c + dims.b * PROFUNDIDAD }
    case 'cilindro':
    case 'cono':
      return { ancho: 2 * dims.r, alto: dims.h + 2 * ACHATAMIENTO * dims.r }
  }
}
