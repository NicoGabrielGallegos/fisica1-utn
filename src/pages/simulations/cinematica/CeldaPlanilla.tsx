import { InlineMath } from 'react-katex'
import NumberField from '../../../components/controles/NumberField'
import { IconoCandado } from '../../../components/iconos'
import type { Resolucion } from '../../../lib/cinematica/motor'
import { simboloDe, type Notacion } from '../../../lib/cinematica/notacion'
import { valorDe } from '../../../lib/cinematica/pasos'
import {
  claveCelda,
  leerCelda,
  valorInicialDeCampo,
  variableDeCelda,
  type Celda,
  type Planilla,
} from '../../../lib/cinematica/planilla'
import { numeroLatex } from '../../../lib/formato'
import { unitToLatex } from '../../../lib/units'
import { aSI, CLASE_DE_CAMPO, factorDe, type Unidades } from './unidades'

/** A cell's new SI value, or undefined to leave it to the engine; `clave` groups consecutive edits for undo. */
export type CambioCelda = (celda: Celda, valorSI: number | undefined, clave: string | null) => void

/**
 * One cell of a body's data sheet: a datum (padlock closed, editable) or left
 * for the engine (padlock open, computed value or "?" while it can't be
 * computed). Closing the padlock keeps the computed value, so no
 * contradiction appears until it's changed.
 *
 * - `tarjeta`: symbol and padlock over the value, for the wide sheet (units
 *   in its column headers).
 * - `fila`: symbol, value, unit and padlock in one line, for the side panel.
 */
export default function CeldaPlanilla({
  planilla,
  resolucion,
  celda,
  notacion,
  unidades,
  conProblema,
  variante = 'tarjeta',
  onCambiar,
}: {
  planilla: Planilla
  resolucion: Resolucion
  celda: Celda
  notacion: Notacion
  unidades: Unidades
  conProblema: boolean
  variante?: 'tarjeta' | 'fila'
  onCambiar: CambioCelda
}) {
  const variable = variableDeCelda(celda)
  const simbolo = simboloDe(variable, notacion)
  const fijado = leerCelda(planilla, celda)
  const dato = fijado !== undefined
  const valor = fijado ?? valorDe(resolucion.tramos, variable)
  const clase = CLASE_DE_CAMPO[celda.campo]
  const factor = factorDe(clase, unidades)
  const clave = claveCelda(celda)

  const borde = conProblema
    ? 'border-red-400 bg-red-50 dark:border-red-500/70 dark:bg-red-950/40'
    : dato
      ? 'border-sky-300 dark:border-sky-700'
      : 'border-neutral-200 bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-900/50'

  const candado = (
    <button
      type="button"
      onClick={() => onCambiar(celda, dato ? undefined : (valor ?? valorInicialDeCampo(celda.campo)), null)}
      aria-pressed={dato}
      aria-label={dato ? `Dejar que el simulador calcule ${simbolo}` : `Fijar ${simbolo} como dato`}
      title={dato ? 'Es un dato: tocá para que lo calcule el simulador' : 'Lo calcula el simulador: tocá para fijarlo como dato'}
      className={`shrink-0 rounded p-0.5 transition ${
        dato
          ? 'text-sky-600 hover:text-sky-800 dark:text-sky-400 dark:hover:text-sky-300'
          : 'text-neutral-400 hover:text-sky-600 dark:text-neutral-500 dark:hover:text-sky-400'
      }`}
    >
      <IconoCandado cerrado={dato} className="h-3.5 w-3.5" />
    </button>
  )

  const contenido =
    dato && valor !== undefined ? (
      <NumberField
        value={valor * factor}
        onChange={(v) => onCambiar(celda, aSI(v, clase, unidades), `celda-${clave}`)}
        ariaLabel={`Valor de ${simbolo} en ${unidades[clase]}`}
        permitirNegativos
      />
    ) : (
      <div className="flex h-9 items-center px-1 text-sm">
        {valor === undefined ? (
          <span className="font-medium text-amber-600 dark:text-amber-400" title="Faltan datos para calcularlo">
            ?
          </span>
        ) : (
          <span className="text-neutral-700 dark:text-neutral-300">
            <InlineMath math={numeroLatex(valor * factor, 4)} />
          </span>
        )}
      </div>
    )

  if (variante === 'fila') {
    return (
      <div className={`flex items-center gap-2 rounded-md border py-0.5 pr-1 pl-2 ${borde}`}>
        <span className="w-9 shrink-0 text-sm text-neutral-700 dark:text-neutral-300">
          <InlineMath math={simbolo} />
        </span>
        <div className="min-w-0 flex-1">{contenido}</div>
        <span className="w-10 shrink-0 text-xs text-neutral-500 dark:text-neutral-400">
          <InlineMath math={unitToLatex(unidades[clase])} />
        </span>
        {candado}
      </div>
    )
  }

  return (
    <div className={`flex min-w-0 flex-col gap-1 rounded-md border px-2 py-1.5 ${borde}`}>
      <div className="flex items-center justify-between gap-1 text-sm text-neutral-700 dark:text-neutral-300">
        <InlineMath math={simbolo} />
        {candado}
      </div>
      {contenido}
    </div>
  )
}

/** For each segment whose Δt came out of a quadratic with two valid roots, buttons to pick one. */
export function EleccionesRaiz({
  resolucion,
  notacion,
  unidades,
  onRaiz,
}: {
  resolucion: Resolucion
  notacion: Notacion
  unidades: Unidades
  onRaiz: (tramo: number, raiz: number) => void
}) {
  const elecciones = resolucion.pasos.filter(
    (p) => p.variable.magnitud === 'dt' && p.raices && p.raices.length > 1 && p.raizElegida !== undefined,
  )
  const factorTiempo = factorDe('time', unidades)
  return elecciones.map((paso) => {
    const k = paso.variable.tramo
    return (
      <div key={k} className="flex flex-wrap items-center gap-2 text-sm text-neutral-700 dark:text-neutral-300">
        <span>
          {notacion.nTramos > 1 && `En el tramo ${k + 1}, `}
          <InlineMath math={simboloDe(paso.variable, notacion)} /> tiene dos soluciones:
        </span>
        {paso.raices!.map((raiz, i) => (
          <button
            key={i}
            type="button"
            aria-pressed={paso.raizElegida === i}
            onClick={() => onRaiz(k, i)}
            className={`rounded-md border px-2.5 py-1 transition ${
              paso.raizElegida === i
                ? 'border-sky-600 bg-sky-600 text-white'
                : 'border-neutral-300 hover:border-sky-400 hover:text-sky-600 dark:border-neutral-600 dark:hover:border-sky-500 dark:hover:text-sky-400'
            }`}
          >
            <InlineMath math={`${numeroLatex(raiz * factorTiempo, 4)}\\ ${unitToLatex(unidades.time)}`} />
          </button>
        ))}
      </div>
    )
  })
}
