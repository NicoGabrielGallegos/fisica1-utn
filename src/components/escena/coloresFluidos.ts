import { FLUIDOS } from '../../lib/fluidos/entorno'

/**
 * Colors for each liquid: a translucent fill for the scene, a line color for
 * its surfaces and a swatch for the controls. Full class names on purpose, so
 * Tailwind sees them.
 */
export interface ColorFluido {
  relleno: string
  linea: string
  muestra: string
}

const POR_FLUIDO: Record<string, ColorFluido> = {
  agua: {
    relleno: 'fill-sky-400/40 dark:fill-sky-500/30',
    linea: 'stroke-sky-600 dark:stroke-sky-400',
    muestra: 'bg-sky-400',
  },
  'agua-de-mar': {
    relleno: 'fill-teal-400/40 dark:fill-teal-500/30',
    linea: 'stroke-teal-600 dark:stroke-teal-400',
    muestra: 'bg-teal-400',
  },
  aceite: {
    relleno: 'fill-amber-300/55 dark:fill-amber-400/35',
    linea: 'stroke-amber-600 dark:stroke-amber-400',
    muestra: 'bg-amber-300',
  },
  glicerina: {
    relleno: 'fill-violet-300/45 dark:fill-violet-400/30',
    linea: 'stroke-violet-600 dark:stroke-violet-400',
    muestra: 'bg-violet-300',
  },
  mercurio: {
    relleno: 'fill-neutral-400/70 dark:fill-neutral-500/60',
    linea: 'stroke-neutral-600 dark:stroke-neutral-300',
    muestra: 'bg-neutral-400',
  },
}

/** For densities that don't match any preset liquid. */
const PROPIOS: ColorFluido[] = [
  {
    relleno: 'fill-emerald-400/40 dark:fill-emerald-500/30',
    linea: 'stroke-emerald-600 dark:stroke-emerald-400',
    muestra: 'bg-emerald-400',
  },
  {
    relleno: 'fill-rose-300/45 dark:fill-rose-400/30',
    linea: 'stroke-rose-600 dark:stroke-rose-400',
    muestra: 'bg-rose-300',
  },
  {
    relleno: 'fill-orange-300/50 dark:fill-orange-400/30',
    linea: 'stroke-orange-600 dark:stroke-orange-400',
    muestra: 'bg-orange-300',
  },
  {
    relleno: 'fill-lime-300/50 dark:fill-lime-400/30',
    linea: 'stroke-lime-600 dark:stroke-lime-400',
    muestra: 'bg-lime-300',
  },
]

/** The preset liquid with this density (within 0.5 %), if any. */
export function fluidoConDensidad(rho: number) {
  return FLUIDOS.find((f) => Math.abs(rho - f.rho) <= 0.005 * f.rho)
}

/**
 * A preset liquid gets its own color. A liquid with a custom density gets one
 * tied to its layer (`idCapa`, e.g. 'capa-3'), not to its position in the
 * stack, so it keeps its color when the layers reorder.
 */
export function colorDeFluido(rho: number, idCapa: string): ColorFluido {
  const fluido = fluidoConDensidad(rho)
  if (fluido && POR_FLUIDO[fluido.id]) return POR_FLUIDO[fluido.id]
  const numero = Number.parseInt(idCapa.replace(/\D/g, ''), 10) || 0
  return PROPIOS[numero % PROPIOS.length]
}
