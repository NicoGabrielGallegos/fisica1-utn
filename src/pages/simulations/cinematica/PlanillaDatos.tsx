import { InlineMath } from 'react-katex'
import UnitSelect from '../../../components/controles/UnitSelect'
import type { Eje, Resolucion } from '../../../lib/cinematica/motor'
import type { Notacion } from '../../../lib/cinematica/notacion'
import {
  camposInstante,
  camposTramo,
  cantidadDeDatos,
  claveCelda,
  datosNecesarios,
  type Campo,
  type CampoTramo,
  type Celda,
  type Planilla,
} from '../../../lib/cinematica/planilla'
import { unitToLatex } from '../../../lib/units'
import CeldaPlanilla, { EleccionesRaiz, type CambioCelda } from './CeldaPlanilla'
import { CLASE_DE_CAMPO, NOMBRE_CLASE, type ClaseUnidad, type Unidades } from './unidades'

const TITULO_CAMPO: Record<Campo, string> = {
  t: 't',
  x: 'x',
  y: 'y',
  vx: 'v_x',
  vy: 'v_y',
  dt: '\\Delta t',
  dx: '\\Delta x',
  dy: '\\Delta y',
  ax: 'a_x',
  ay: 'a_y',
}
/** In 1D the axis goes without saying. */
const TITULO_1D: Partial<Record<Campo, string>> = { vx: 'v', ax: 'a' }
/** 1D segment fields, in the order the sheet has always shown them. */
const CAMPOS_TRAMO_1D: readonly CampoTramo[] = ['ax', 'dt', 'dx']

/**
 * The data sheet of a body: the starting instant and the segments (see
 * CeldaPlanilla for how each cell works).
 *
 * - In 1D each segment is one row: the instant it ends at (t, x, v) and its
 *   own a, Δt, Δx.
 * - In the plane each segment takes two rows aligned by column — its own
 *   Δt, Δx, Δy, a_x, a_y and then the instant it ends at (t, x, y, v_x, v_y) —
 *   so every column pairs a quantity with its change or rate.
 */
export default function PlanillaDatos({
  ejes,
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
  ejes: readonly Eje[]
  planilla: Planilla
  resolucion: Resolucion
  unidades: Unidades
  /** Keys (claveCelda) of the cells involved in a contradiction. */
  celdasConProblema: Set<string>
  onUnidad: (clase: ClaseUnidad, unidad: string) => void
  onCambiar: CambioCelda
  onAgregarTramo: () => void
  onQuitarTramo: (tramo: number) => void
  onRaiz: (tramo: number, raiz: number) => void
}) {
  const enPlano = ejes.length > 1
  const notacion: Notacion = { nTramos: planilla.tramos.length, conEje: enPlano }
  const necesarios = datosNecesarios(planilla, ejes.length)
  const datos = cantidadDeDatos(planilla)

  const celdaDe = (c: Celda) => (
    <CeldaPlanilla
      key={claveCelda(c)}
      planilla={planilla}
      resolucion={resolucion}
      celda={c}
      notacion={notacion}
      unidades={unidades}
      conProblema={celdasConProblema.has(claveCelda(c))}
      onCambiar={onCambiar}
    />
  )

  const deInstante = camposInstante(ejes)
  const deTramo = enPlano ? camposTramo(ejes) : CAMPOS_TRAMO_1D
  const titulo = (campo: Campo) => (enPlano ? TITULO_CAMPO[campo] : (TITULO_1D[campo] ?? TITULO_CAMPO[campo]))
  const conUnidad = (campo: Campo) => `${titulo(campo)}\\ (${unitToLatex(unidades[CLASE_DE_CAMPO[campo]])})`
  const encabezados = enPlano
    ? deInstante.map((campo, i) => `${conUnidad(campo)},\\ ${conUnidad(deTramo[i])}`)
    : [...deInstante, ...deTramo].map(conUnidad)

  const fila = enPlano
    ? 'grid grid-cols-[4.5rem_repeat(5,minmax(6rem,1fr))_1.5rem] items-stretch gap-1.5'
    : 'grid grid-cols-[4.5rem_repeat(6,minmax(5.5rem,1fr))_1.5rem] items-stretch gap-1.5'
  const rotulo = 'self-center text-sm font-medium text-neutral-700 dark:text-neutral-300'
  const botonQuitar = (k: number) =>
    planilla.tramos.length > 1 ? (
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
    )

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
        <div className={`${enPlano ? 'min-w-[42rem]' : 'min-w-[40rem]'} space-y-1.5`}>
          <div className={`${fila} text-xs text-neutral-500 dark:text-neutral-400`}>
            <span />
            {encabezados.map((math) => (
              <span key={math} className="px-2">
                <InlineMath math={math} />
              </span>
            ))}
            <span />
          </div>

          <div className={fila}>
            <span className={rotulo}>Inicio</span>
            {deInstante.map((campo) => celdaDe({ instante: 0, campo }))}
            {!enPlano && <span className="col-span-3" />}
            <span />
          </div>

          {planilla.tramos.map((_, k) =>
            enPlano ? (
              <div key={k} className="space-y-1.5 border-t border-neutral-200 pt-1.5 dark:border-neutral-800">
                <div className={fila}>
                  <span className={rotulo}>Tramo {k + 1}</span>
                  {deTramo.map((campo) => celdaDe({ tramo: k, campo }))}
                  {botonQuitar(k)}
                </div>
                <div className={fila}>
                  <span className="self-center pl-2 text-xs text-neutral-500 dark:text-neutral-400">
                    {k === planilla.tramos.length - 1 ? 'Final' : `Instante ${k + 1}`}
                  </span>
                  {deInstante.map((campo) => celdaDe({ instante: k + 1, campo }))}
                  <span />
                </div>
              </div>
            ) : (
              <div key={k} className={fila}>
                <span className={rotulo}>Tramo {k + 1}</span>
                {deInstante.map((campo) => celdaDe({ instante: k + 1, campo }))}
                {deTramo.map((campo) => celdaDe({ tramo: k, campo }))}
                {botonQuitar(k)}
              </div>
            ),
          )}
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

      <EleccionesRaiz resolucion={resolucion} notacion={notacion} unidades={unidades} onRaiz={onRaiz} />
    </div>
  )
}
