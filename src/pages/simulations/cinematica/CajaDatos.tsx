import type { ReactNode } from 'react'
import { InlineMath } from 'react-katex'
import { formulaLatex } from '../../../lib/cinematica/formulas'
import type { Eje, Problema, Resolucion } from '../../../lib/cinematica/motor'
import { simboloDe, variableDeMarcador, type Notacion } from '../../../lib/cinematica/notacion'
import { celdasDeProblema, type Celda, type Planilla } from '../../../lib/cinematica/planilla'
import { CAJA, ROTULO, simbolosQueFaltan } from './comun'
import PlanillaDatos from './PlanillaDatos'
import type { ClaseUnidad, Unidades } from './unidades'

/** A problem of the engine as a sentence for the user. */
function mensajeDe(p: Problema, notacion: Notacion): ReactNode {
  switch (p.tipo) {
    case 'contradiccion': {
      if (p.formula === 'continuidad') return 'Los datos no son compatibles entre sí.'
      const tramo = p.variables[0].tramo
      const eje = p.variables.find((v) => v.eje)?.eje ?? 'x'
      const formula = formulaLatex(p.formula, (m) => simboloDe(variableDeMarcador(m, tramo, eje), notacion))
      return (
        <>
          Sobran datos y no son compatibles: no se cumple <InlineMath math={formula} />. Soltá alguno (tocá su candado) o
          corregí su valor.
        </>
      )
    }
    case 'sin-solucion': {
      const tramo = notacion.nTramos > 1 ? `En el tramo ${p.tramo + 1}, ` : ''
      const lugar = notacion.conEje && p.eje === 'y' ? 'esa altura' : 'esa posición'
      switch (p.motivo) {
        case 'no-alcanza':
          return `${tramo}el cuerpo nunca llega a ${lugar} con esa velocidad y esa aceleración.`
        case 'tiempo-negativo':
          return `${tramo}el cuerpo tendría esos valores antes de empezar: haría falta un tiempo negativo.`
        case 'incompatible':
          return `${tramo}los datos no son compatibles entre sí (por ejemplo, la velocidad cambia sin aceleración, o sin que pase tiempo).`
      }
      break
    }
    case 'tiempo-negativo':
      return notacion.nTramos > 1
        ? `El tramo ${p.tramo + 1} terminaría antes de empezar (Δt negativo).`
        : 'El movimiento terminaría antes de empezar (Δt negativo).'
  }
}

/** What the engine says about a body's data (missing, contradictory, impossible), plus extra notes; nothing if all is well. */
export function MensajesDatos({
  resolucion,
  notacion,
  avisos,
  className = '',
}: {
  resolucion: Resolucion
  notacion: Notacion
  avisos?: ReactNode
  className?: string
}) {
  const problemas = resolucion.problemas
  const faltan = simbolosQueFaltan(resolucion, notacion)
  if (problemas.length === 0 && faltan.length === 0 && !avisos) return null
  return (
    <div className={`space-y-2 ${className}`}>
      {problemas.map((p, i) => (
        <p
          key={i}
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
        >
          {mensajeDe(p, notacion)}
        </p>
      ))}
      {faltan.length > 0 && (
        <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
          Con estos datos no se puede calcular <InlineMath math={faltan.join(',\\ ')} />. Fijá algún otro valor (tocá su
          candado).
        </p>
      )}
      {avisos}
    </div>
  )
}

/**
 * The "Datos" box of a kinematics simulation: the selected body's sheet, the
 * tabs to switch bodies and what the engine says about the data (missing,
 * contradictory, impossible).
 */
export default function CajaDatos({
  ejes,
  nombre,
  planilla,
  resolucion,
  unidades,
  pestanias,
  avisos,
  onUnidad,
  onCambiar,
  onAgregarTramo,
  onQuitarTramo,
  onRaiz,
}: {
  ejes: readonly Eje[]
  /** " del cuerpo A" when there are several bodies, or "". */
  nombre: string
  planilla: Planilla
  resolucion: Resolucion
  unidades: Unidades
  pestanias: ReactNode
  /** Extra notes under the engine's messages. */
  avisos?: ReactNode
  onUnidad: (clase: ClaseUnidad, unidad: string) => void
  onCambiar: (celda: Celda, valorSI: number | undefined, clave: string | null) => void
  onAgregarTramo: () => void
  onQuitarTramo: (tramo: number) => void
  onRaiz: (tramo: number, raiz: number) => void
}) {
  const notacion: Notacion = { nTramos: planilla.tramos.length, conEje: ejes.length > 1 }

  return (
    <div className={CAJA}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className={ROTULO}>Datos{nombre}</h2>
          <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
            Con el candado cerrado el valor es un dato; abierto, lo calcula el simulador.
          </p>
        </div>
        {pestanias}
      </div>
      <div className="mt-4">
        <PlanillaDatos
          ejes={ejes}
          planilla={planilla}
          resolucion={resolucion}
          unidades={unidades}
          celdasConProblema={new Set(resolucion.problemas.flatMap(celdasDeProblema))}
          onUnidad={onUnidad}
          onCambiar={onCambiar}
          onAgregarTramo={onAgregarTramo}
          onQuitarTramo={onQuitarTramo}
          onRaiz={onRaiz}
        />
      </div>
      <MensajesDatos resolucion={resolucion} notacion={notacion} avisos={avisos} className="mt-4" />
    </div>
  )
}
