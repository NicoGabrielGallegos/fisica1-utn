import { InlineMath } from 'react-katex'
import NumberField from '../../../components/controles/NumberField'
import UnitSelect from '../../../components/controles/UnitSelect'
import { IconoCandado } from '../../../components/iconos'
import type { Resolucion } from '../../../lib/cinematica/motor'
import { simboloDe, type Notacion } from '../../../lib/cinematica/notacion'
import { valorDe } from '../../../lib/cinematica/pasos'
import {
  CAMPOS_INSTANTE,
  CAMPOS_TRAMO,
  cantidadDeDatos,
  claveCelda,
  datosNecesarios,
  leerCelda,
  variableDeCelda,
  type Campo,
  type Celda,
  type Planilla,
} from '../../../lib/cinematica/planilla'
import { numeroLatex } from '../../../lib/formato'
import { unitToLatex } from '../../../lib/units'
import { aSI, CLASE_DE_CAMPO, factorDe, NOMBRE_CLASE, type ClaseUnidad, type Unidades } from './unidades'

const COLUMNAS: readonly Campo[] = [...CAMPOS_INSTANTE, ...CAMPOS_TRAMO]
const TITULO_COLUMNA: Record<Campo, string> = { t: 't', x: 'x', v: 'v', a: 'a', dt: '\\Delta t', dx: '\\Delta x' }

/** Value a cell starts with when it becomes a datum and the engine had no value for it. */
const VALOR_INICIAL: Record<Campo, number> = { t: 0, x: 0, v: 0, a: 0, dt: 1, dx: 0 }

function CeldaPlanilla({
  simbolo,
  valor,
  dato,
  conProblema,
  clase,
  unidades,
  onAlternar,
  onCambiar,
}: {
  simbolo: string
  /** SI value, given or computed; undefined while unknown. */
  valor: number | undefined
  dato: boolean
  conProblema: boolean
  clase: ClaseUnidad
  unidades: Unidades
  onAlternar: () => void
  onCambiar: (valorSI: number) => void
}) {
  const factor = factorDe(clase, unidades)
  const borde = conProblema
    ? 'border-red-400 bg-red-50 dark:border-red-500/70 dark:bg-red-950/40'
    : dato
      ? 'border-sky-300 dark:border-sky-700'
      : 'border-neutral-200 bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-900/50'
  return (
    <div className={`flex min-w-0 flex-col gap-1 rounded-md border px-2 py-1.5 ${borde}`}>
      <div className="flex items-center justify-between gap-1 text-sm text-neutral-700 dark:text-neutral-300">
        <InlineMath math={simbolo} />
        <button
          type="button"
          onClick={onAlternar}
          aria-pressed={dato}
          title={dato ? 'Es un dato: tocá para que lo calcule el simulador' : 'Lo calcula el simulador: tocá para fijarlo como dato'}
          className={`rounded p-0.5 transition ${
            dato
              ? 'text-sky-600 hover:text-sky-800 dark:text-sky-400 dark:hover:text-sky-300'
              : 'text-neutral-400 hover:text-sky-600 dark:text-neutral-500 dark:hover:text-sky-400'
          }`}
        >
          <IconoCandado cerrado={dato} className="h-3.5 w-3.5" />
        </button>
      </div>
      {dato && valor !== undefined ? (
        <NumberField
          value={valor * factor}
          onChange={(v) => onCambiar(aSI(v, clase, unidades))}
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
      )}
    </div>
  )
}

/**
 * The data sheet of a 1D body: the starting instant and one row per segment
 * (its a, Δt, Δx and the instant it ends at). Each cell is a datum (padlock
 * closed, editable) or left for the engine (padlock open, computed value or
 * "?" while it can't be computed).
 */
export default function PlanillaDatos({
  planilla,
  resolucion,
  unidades,
  celdasConProblema,
  onUnidad,
  onCambiar,
  onAgregarTramo,
  onQuitarTramo,
  onRaiz,
}: {
  planilla: Planilla
  resolucion: Resolucion
  unidades: Unidades
  /** Keys (claveCelda) of the cells involved in a contradiction. */
  celdasConProblema: Set<string>
  onUnidad: (clase: ClaseUnidad, unidad: string) => void
  /** A cell's new SI value, or undefined to leave it to the engine. */
  onCambiar: (celda: Celda, valorSI: number | undefined, clave: string | null) => void
  onAgregarTramo: () => void
  onQuitarTramo: (tramo: number) => void
  onRaiz: (tramo: number, raiz: number) => void
}) {
  const notacion: Notacion = { nTramos: planilla.tramos.length, conEje: false }
  const necesarios = datosNecesarios(planilla)
  const datos = cantidadDeDatos(planilla)

  function celdaDe(c: Celda) {
    const variable = variableDeCelda(c)
    const dato = leerCelda(planilla, c)
    const valor = dato ?? valorDe(resolucion.tramos, variable)
    const clave = claveCelda(c)
    return (
      <CeldaPlanilla
        key={clave}
        simbolo={simboloDe(variable, notacion)}
        valor={valor}
        dato={dato !== undefined}
        conProblema={celdasConProblema.has(clave)}
        clase={CLASE_DE_CAMPO[c.campo]}
        unidades={unidades}
        onAlternar={() => onCambiar(c, dato !== undefined ? undefined : (valor ?? VALOR_INICIAL[c.campo]), null)}
        onCambiar={(v) => onCambiar(c, v, `celda-${clave}`)}
      />
    )
  }

  /** Segments whose Δt came out of a quadratic with more than one valid root. */
  const elecciones = resolucion.pasos.filter(
    (p) => p.variable.magnitud === 'dt' && p.raices && p.raices.length > 1 && p.raizElegida !== undefined,
  )

  const fila = 'grid grid-cols-[4.5rem_repeat(6,minmax(5.5rem,1fr))_1.5rem] items-stretch gap-1.5'
  const factorTiempo = factorDe('time', unidades)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {(['length', 'time', 'speed', 'acceleration'] as const).map((clase) => (
          <label key={clase} className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
            {NOMBRE_CLASE[clase]}
            <UnitSelect
              kind={clase}
              value={unidades[clase]}
              onChange={(u) => onUnidad(clase, u)}
              ariaLabel={`Unidad de ${NOMBRE_CLASE[clase].toLowerCase()}`}
            />
          </label>
        ))}
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="min-w-[40rem] space-y-1.5">
          <div className={`${fila} text-xs text-neutral-500 dark:text-neutral-400`}>
            <span />
            {COLUMNAS.map((campo) => (
              <span key={campo} className="px-2">
                <InlineMath math={`${TITULO_COLUMNA[campo]}\\ (${unitToLatex(unidades[CLASE_DE_CAMPO[campo]])})`} />
              </span>
            ))}
            <span />
          </div>

          <div className={fila}>
            <span className="self-center text-sm font-medium text-neutral-700 dark:text-neutral-300">Inicio</span>
            {CAMPOS_INSTANTE.map((campo) => celdaDe({ instante: 0, campo }))}
            <span className="col-span-4" />
          </div>

          {planilla.tramos.map((_, k) => (
            <div key={k} className={fila}>
              <span className="self-center text-sm font-medium text-neutral-700 dark:text-neutral-300">Tramo {k + 1}</span>
              {CAMPOS_INSTANTE.map((campo) => celdaDe({ instante: k + 1, campo }))}
              {CAMPOS_TRAMO.map((campo) => celdaDe({ tramo: k, campo }))}
              {planilla.tramos.length > 1 ? (
                <button
                  type="button"
                  onClick={() => onQuitarTramo(k)}
                  aria-label={`Quitar el tramo ${k + 1}`}
                  title="Quitar este tramo"
                  className="self-center rounded px-1 text-neutral-400 transition hover:text-red-600 dark:text-neutral-500 dark:hover:text-red-400"
                >
                  ×
                </button>
              ) : (
                <span />
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onAgregarTramo}
          className="rounded-md border border-dashed border-neutral-300 px-3 py-1.5 text-sm text-neutral-600 transition hover:border-sky-400 hover:text-sky-600 dark:border-neutral-600 dark:text-neutral-400 dark:hover:border-sky-500 dark:hover:text-sky-400"
        >
          + Agregar tramo
        </button>
        <p
          className={`text-xs ${datos === necesarios ? 'text-neutral-500 dark:text-neutral-400' : 'text-amber-700 dark:text-amber-400'}`}
        >
          Datos fijados: {datos} de {necesarios} necesarios
          {datos < necesarios && ' · faltan datos'}
          {datos > necesarios && ' · sobran datos: tienen que ser compatibles entre sí'}
        </p>
      </div>

      {elecciones.map((paso) => {
        const k = paso.variable.tramo
        const simbolo = simboloDe(paso.variable, notacion)
        return (
          <div key={k} className="flex flex-wrap items-center gap-2 text-sm text-neutral-700 dark:text-neutral-300">
            <span>
              En el tramo {k + 1}, <InlineMath math={simbolo} /> tiene dos soluciones:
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
      })}
    </div>
  )
}
