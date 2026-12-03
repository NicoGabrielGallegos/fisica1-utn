import { BlockMath } from 'react-katex'
import type { Resolucion } from '../../../lib/cinematica/motor'
import type { Notacion } from '../../../lib/cinematica/notacion'
import { pasoLatex } from '../../../lib/cinematica/pasos'
import { CAJA, ROTULO } from './comun'

/** The "Cálculo" box: every value that isn't a datum, one line each, in the order the engine found them. */
export default function CajaCalculo({
  nombre,
  resolucion,
  notacion,
}: {
  /** " del cuerpo A" when there are several bodies, or "". */
  nombre: string
  resolucion: Resolucion
  notacion: Notacion
}) {
  const pasos = resolucion.pasos
    .map((p) => pasoLatex(p, resolucion.tramos, notacion))
    .filter((p): p is string => p !== null)

  return (
    <div className={CAJA}>
      <h2 className={ROTULO}>Cálculo{nombre}</h2>
      {pasos.length === 0 ? (
        <p className="mt-3 text-sm text-neutral-600 dark:text-neutral-400">
          Todavía no hay nada para calcular: todos los valores conocidos son datos.
        </p>
      ) : (
        <>
          <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
            Los valores que no son datos, en el orden en que los calcula el simulador (en unidades del SI).
          </p>
          <ol className="mt-3 space-y-1">
            {pasos.map((latex, i) => (
              <li key={i} className="flex items-baseline gap-3">
                <span className="w-5 shrink-0 text-right text-xs text-neutral-400 tabular-nums dark:text-neutral-500">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1 overflow-x-auto text-neutral-700 dark:text-neutral-300 [&_.katex-display]:my-2 [&_.katex-display]:text-left">
                  <BlockMath math={latex} />
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  )
}
