import { useId } from 'react'
import type { Solido } from '../../lib/fluidos/solidos'
import { useEscena, type Punto } from './contexto'
import { CotaVertical, EtiquetaMath } from './Escena'
import { ACHATAMIENTO, PROFUNDIDAD } from './proyeccion'

/**
 * Pseudo-3D drawing of a solid resting with its base centered on (0, 0), using
 * the projection in ./proyeccion. Hidden edges are dashed, and every dimension
 * is labelled with its value so the drawing itself carries the scale.
 */

/** Points of the ellipse centered at (cx, cy) between angles `desde` and `hasta`. */
function arco(cx: number, cy: number, rx: number, ry: number, desde: number, hasta: number): Punto[] {
  const pasos = 48
  return Array.from({ length: pasos + 1 }, (_, i) => {
    const t = desde + ((hasta - desde) * i) / pasos
    return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)] as const
  })
}

const BORDE = 'stroke-sky-800 dark:stroke-sky-200'
const RELLENO = 'fill-sky-500'
const COTA = 'stroke-neutral-600 dark:stroke-neutral-300'

export default function CuerpoGeometrico({
  solido,
  opacidad,
  medida,
}: {
  solido: Solido
  opacidad: number
  /** Formats a length in metres as LaTeX (value + unit) for the dimension labels. */
  medida: (metros: number) => string
}) {
  const { ruta } = useEscena()
  // useId() output contains characters that break `url(#…)` references.
  const idBrillo = `brillo-${useId().replace(/[^\w-]/g, '')}`

  const cara = (puntos: readonly Punto[], factor = 1) => (
    <path
      d={ruta(puntos, true)}
      className={`${RELLENO} ${BORDE}`}
      fillOpacity={Math.min(1, opacidad * factor)}
      strokeWidth={1.5}
      strokeLinejoin="round"
    />
  )
  const linea = (puntos: readonly Punto[], { oculta = false, clase = BORDE, ancho = 1.25 } = {}) => (
    <path
      d={ruta(puntos)}
      className={clase}
      fill="none"
      strokeWidth={ancho}
      strokeDasharray={oculta ? '4 3' : undefined}
    />
  )
  const cota = (simbolo: string, metros: number) => `${simbolo} = ${medida(metros)}`

  const { tipo, dims } = solido

  if (tipo === 'esfera') {
    const { r } = dims
    const cy = r
    const borde = arco(0, cy, r, r, 0, 2 * Math.PI)
    const extremoRadio: Punto = [r * Math.SQRT1_2, cy + r * Math.SQRT1_2]
    return (
      <g>
        <defs>
          <radialGradient id={idBrillo} cx="35%" cy="30%" r="65%">
            <stop offset="0%" stopColor="white" stopOpacity={0.55} />
            <stop offset="100%" stopColor="white" stopOpacity={0} />
          </radialGradient>
        </defs>
        {cara(borde)}
        <path d={ruta(borde, true)} fill={`url(#${idBrillo})`} />
        {linea(arco(0, cy, r, r * ACHATAMIENTO, 0, Math.PI), { oculta: true, ancho: 1 })}
        {linea(arco(0, cy, r, r * ACHATAMIENTO, Math.PI, 2 * Math.PI))}
        {linea([[0, cy], extremoRadio], { clase: COTA })}
        <EtiquetaMath x={extremoRadio[0]} y={extremoRadio[1]} math={cota('r', r)} ancla="izq" dx={6} dy={6} />
      </g>
    )
  }

  if (tipo === 'cubo' || tipo === 'prisma') {
    const { a } = dims
    const b = tipo === 'cubo' ? a : dims.b
    const c = tipo === 'cubo' ? a : dims.c
    const d = b * PROFUNDIDAD
    const x0 = -(a + d) / 2
    const x1 = x0 + a
    return (
      <g>
        {cara([[x0, 0], [x1, 0], [x1, c], [x0, c]])}
        {cara([[x0, c], [x1, c], [x1 + d, c + d], [x0 + d, c + d]], 0.6)}
        {cara([[x1, 0], [x1 + d, d], [x1 + d, c + d], [x1, c]], 1.35)}
        {linea([[x0, 0], [x0 + d, d], [x1 + d, d]], { oculta: true, ancho: 1 })}
        {linea([[x0 + d, d], [x0 + d, c + d]], { oculta: true, ancho: 1 })}
        <EtiquetaMath x={(x0 + x1) / 2} y={0} math={cota('a', a)} dy={-15} />
        {tipo === 'prisma' && (
          <>
            <CotaVertical x={x0} y0={0} y1={c} math={cota('c', c)} lado="izq" />
            <EtiquetaMath x={x1 + d / 2} y={d / 2} math={cota('b', b)} ancla="izq" dx={8} dy={-6} />
          </>
        )}
      </g>
    )
  }

  // Cilindro y cono: circular base seen at an angle, as an ellipse centered at
  // (0, e) so its lowest point touches the ground.
  const { r, h } = dims
  const e = r * ACHATAMIENTO
  const frenteBase = arco(0, e, r, e, Math.PI, 2 * Math.PI)
  const dorsoBase = arco(0, e, r, e, 0, Math.PI)

  if (tipo === 'cilindro') {
    const cima = e + h
    const lateral: Punto[] = [
      [-r, e],
      [-r, cima],
      ...arco(0, cima, r, e, Math.PI, 2 * Math.PI),
      [r, e],
      ...[...frenteBase].reverse(),
    ]
    return (
      <g>
        {cara(lateral)}
        {cara(arco(0, cima, r, e, 0, 2 * Math.PI), 0.6)}
        {linea(dorsoBase, { oculta: true, ancho: 1 })}
        {linea([[0, cima], [r, cima]], { clase: COTA })}
        <EtiquetaMath x={r} y={cima} math={cota('r', r)} ancla="izq" dx={6} dy={8} />
        <CotaVertical x={-r} y0={e} y1={cima} math={cota('h', h)} lado="izq" />
      </g>
    )
  }

  // Cono. The silhouette's straight sides are the tangents from the apex to the
  // base ellipse. In the ellipse's normalized coordinates (unit circle) the apex
  // sits at height k = h / e, and the tangent points are at height 1/k, so
  // they lie at angles asin(1/k) and π − asin(1/k), on the back half.
  const vertice: Punto = [0, e + h]
  const k = h / e
  const radio = (
    <>
      {linea([[0, e], [r, e]], { clase: COTA })}
      <EtiquetaMath x={r} y={e} math={cota('r', r)} ancla="izq" dx={6} />
      <CotaVertical x={-r} y0={e} y1={e + h} math={cota('h', h)} lado="izq" />
    </>
  )

  if (k <= 1) {
    // Apex inside the base ellipse (a very flat cone seen from above): the
    // whole base outline is the silhouette and no base edge is hidden.
    return (
      <g>
        {cara(arco(0, e, r, e, 0, 2 * Math.PI))}
        {linea([[0, e], vertice], { clase: COTA, oculta: true })}
        {radio}
      </g>
    )
  }

  const t = Math.asin(1 / k)
  return (
    <g>
      {cara([vertice, ...arco(0, e, r, e, t, -Math.PI - t)])}
      {linea(arco(0, e, r, e, t, Math.PI - t), { oculta: true, ancho: 1 })}
      {linea([[0, e], vertice], { clase: COTA, oculta: true })}
      {radio}
    </g>
  )
}
