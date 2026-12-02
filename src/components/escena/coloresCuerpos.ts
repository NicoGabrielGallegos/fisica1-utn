import type { ChartColor } from '../FunctionChart'

/**
 * One hue per body of a kinematics simulation, used alike in the scene, the
 * readouts and the charts. Green and red are left out: they're the velocity
 * and acceleration arrows (as in the calculators' v and a charts).
 */
export const COLORES_CUERPOS = [
  {
    grafico: 'blue',
    relleno: 'fill-sky-600 dark:fill-sky-500',
    trazo: 'stroke-sky-600 dark:stroke-sky-400',
    muestra: 'bg-sky-600 dark:bg-sky-400',
  },
  {
    grafico: 'amber',
    relleno: 'fill-amber-500 dark:fill-amber-500',
    trazo: 'stroke-amber-500 dark:stroke-amber-400',
    muestra: 'bg-amber-500 dark:bg-amber-400',
  },
  {
    grafico: 'violet',
    relleno: 'fill-violet-600 dark:fill-violet-500',
    trazo: 'stroke-violet-600 dark:stroke-violet-400',
    muestra: 'bg-violet-600 dark:bg-violet-400',
  },
  {
    grafico: 'pink',
    relleno: 'fill-pink-500 dark:fill-pink-500',
    trazo: 'stroke-pink-500 dark:stroke-pink-400',
    muestra: 'bg-pink-500 dark:bg-pink-400',
  },
] as const satisfies readonly { grafico: ChartColor; relleno: string; trazo: string; muestra: string }[]

export type ColorCuerpo = (typeof COLORES_CUERPOS)[number]
