import type { ReactNode } from 'react'
import { InlineMath } from 'react-katex'
import type { ColorCuerpo } from '../../../components/escena/coloresCuerpos'
import { IconoChevron } from '../../../components/iconos'
import type { Resolucion } from '../../../lib/cinematica/motor'
import type { Movimiento } from '../../../lib/cinematica/movimiento'
import type { Notacion } from '../../../lib/cinematica/notacion'
import {
  camposInstante,
  camposTramo,
  cantidadDeDatos,
  claveCelda,
  datosNecesarios,
  type Celda,
  type Planilla,
} from '../../../lib/cinematica/planilla'
import { numeroLatex } from '../../../lib/formato'
import { unitToLatex } from '../../../lib/units'
import { MensajesDatos } from './CajaDatos'
import CeldaPlanilla, { EleccionesRaiz, type CambioCelda } from './CeldaPlanilla'
import { puntosDelRecorrido, sinRuido, type Visibles } from './comun'
import { factorDe, type ClaseUnidad, type Unidades } from './unidades'

const EJES = ['x', 'y'] as const
const SEPARADOR = 'border-t border-neutral-200 pt-3 dark:border-neutral-700'
const SUBTITULO = 'text-xs font-medium text-neutral-700 dark:text-neutral-300'

/** Title row of a body's panel, with the way back to the general one. */
function Encabezado({ colores, children, onVolver }: { colores: ColorCuerpo; children: ReactNode; onVolver: () => void }) {
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={onVolver}
        aria-label="Volver al panel general"
        title="Volver (Esc)"
        className="rounded-md p-1 text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-800 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
      >
        <IconoChevron className="h-4 w-4 rotate-90" />
      </button>
      <span className={`h-3 w-3 shrink-0 rounded-sm ${colores.muestra}`} aria-hidden />
      <h3 className="text-sm font-medium text-neutral-800 dark:text-neutral-200">{children}</h3>
    </div>
  )
}

function BotonIr({ onIr }: { onIr: () => void }) {
  return (
    <button
      type="button"
      onClick={onIr}
      title="Llevar el reloj a este instante"
      className="shrink-0 rounded px-1.5 py-0.5 text-xs text-sky-600 transition hover:bg-sky-50 dark:text-sky-400 dark:hover:bg-sky-950/60"
    >
      Ir ▸
    </button>
  )
}

function Casilla({ marcada, onCambiar, children }: { marcada: boolean; onCambiar: (v: boolean) => void; children: ReactNode }) {
  return (
    <label className="flex items-center gap-2 text-sm text-neutral-700 dark:text-neutral-300">
      <input
        type="checkbox"
        checked={marcada}
        onChange={(e) => onCambiar(e.target.checked)}
        className="h-4 w-4 accent-sky-600"
      />
      {children}
    </label>
  )
}

/**
 * Side panel of a body, opened by touching it in the scene: which of its
 * arrows to show and its whole data sheet, one cell per row, to edit the
 * segments right there, with what the engine says about the data.
 */
export function PanelCuerpo({
  nombre,
  colores,
  planilla,
  resolucion,
  unidades,
  celdasConProblema,
  avisos,
  visibles,
  puedeQuitarse,
  onVisibles,
  onCambiar,
  onAgregarTramo,
  onQuitarTramo,
  onRaiz,
  onQuitar,
  onVolver,
}: {
  nombre: string
  colores: ColorCuerpo
  planilla: Planilla
  resolucion: Resolucion
  unidades: Unidades
  celdasConProblema: Set<string>
  /** Extra notes under the engine's messages. */
  avisos?: ReactNode
  visibles: Visibles
  puedeQuitarse: boolean
  onVisibles: (cambio: Partial<Visibles>) => void
  onCambiar: CambioCelda
  onAgregarTramo: () => void
  onQuitarTramo: (tramo: number) => void
  onRaiz: (tramo: number, raiz: number) => void
  onQuitar: () => void
  onVolver: () => void
}) {
  const n = planilla.tramos.length
  const notacion: Notacion = { nTramos: n, conEje: true }
  const necesarios = datosNecesarios(planilla, EJES.length)
  const datos = cantidadDeDatos(planilla)
  const fila = (c: Celda) => (
    <CeldaPlanilla
      key={claveCelda(c)}
      planilla={planilla}
      resolucion={resolucion}
      celda={c}
      notacion={notacion}
      unidades={unidades}
      conProblema={celdasConProblema.has(claveCelda(c))}
      variante="fila"
      onCambiar={onCambiar}
    />
  )

  return (
    <div className="space-y-4">
      <Encabezado colores={colores} onVolver={onVolver}>
        Cuerpo {nombre}
      </Encabezado>

      <div className="space-y-1.5">
        <p className={SUBTITULO}>Mostrar</p>
        <Casilla marcada={visibles.velocidad} onCambiar={(velocidad) => onVisibles({ velocidad })}>
          Velocidad en el instante actual
        </Casilla>
        <Casilla marcada={visibles.velocidadInicial} onCambiar={(velocidadInicial) => onVisibles({ velocidadInicial })}>
          Velocidad inicial
        </Casilla>
        <Casilla marcada={visibles.componentes} onCambiar={(componentes) => onVisibles({ componentes })}>
          Componentes de la velocidad
        </Casilla>
        <Casilla marcada={visibles.aceleracion} onCambiar={(aceleracion) => onVisibles({ aceleracion })}>
          Aceleración
        </Casilla>
      </div>

      <div className={`space-y-3 ${SEPARADOR}`}>
        <div>
          <p className={SUBTITULO}>Datos</p>
          <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
            Candado cerrado: es un dato. Abierto: lo calcula el simulador.
          </p>
        </div>

        <MensajesDatos resolucion={resolucion} notacion={notacion} avisos={avisos} />

        <div className="space-y-1">
          <p className="text-xs text-neutral-500 dark:text-neutral-400">Inicio</p>
          {camposInstante(EJES).map((campo) => fila({ instante: 0, campo }))}
        </div>

        {planilla.tramos.map((_, k) => (
          <details key={k} open className="group space-y-1">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-medium text-neutral-700 dark:text-neutral-300">
              <span className="flex items-center gap-1">
                <IconoChevron className="h-3.5 w-3.5 -rotate-90 transition group-open:rotate-0" />
                Tramo {k + 1}
              </span>
              {n > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault()
                    onQuitarTramo(k)
                  }}
                  aria-label={`Quitar el tramo ${k + 1}`}
                  title="Quitar este tramo"
                  className="rounded px-1 text-neutral-400 transition hover:text-red-600 dark:text-neutral-500 dark:hover:text-red-400"
                >
                  ×
                </button>
              )}
            </summary>
            <div className="space-y-1 pt-1">
              {camposTramo(EJES).map((campo) => fila({ tramo: k, campo }))}
              <p className="pt-1 text-xs text-neutral-500 dark:text-neutral-400">
                {k === n - 1 ? 'Al final' : `Al terminar el tramo ${k + 1}`}
              </p>
              {camposInstante(EJES).map((campo) => fila({ instante: k + 1, campo }))}
            </div>
          </details>
        ))}

        <button
          type="button"
          onClick={onAgregarTramo}
          className="w-full rounded-md border border-dashed border-neutral-300 px-3 py-1.5 text-sm text-neutral-600 transition hover:border-sky-400 hover:text-sky-600 dark:border-neutral-600 dark:text-neutral-400 dark:hover:border-sky-500 dark:hover:text-sky-400"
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
        <EleccionesRaiz resolucion={resolucion} notacion={notacion} unidades={unidades} onRaiz={onRaiz} />
      </div>

      {puedeQuitarse && (
        <div className={SEPARADOR}>
          <button
            type="button"
            onClick={onQuitar}
            className="w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm text-neutral-600 transition hover:border-red-400 hover:text-red-600 dark:border-neutral-600 dark:text-neutral-400 dark:hover:border-red-500 dark:hover:text-red-400"
          >
            Quitar este cuerpo
          </button>
        </div>
      )}
    </div>
  )
}

/**
 * Side panel of a body's path, opened by touching the path in the scene: its
 * totals, its local maxima and minima of height (shown on the scene as dots
 * if asked) and its instants (start, end of each segment, end), each one with
 * its time, position and velocity, a box to mark it on the scene and a button
 * to take the clock there.
 */
export function PanelRecorrido({
  nombre,
  colores,
  movimiento: m,
  unidades,
  destacados,
  conExtremos,
  onDestacar,
  onExtremos,
  onIrA,
  onVolver,
}: {
  nombre: string
  colores: ColorCuerpo
  movimiento: Movimiento
  unidades: Unidades
  destacados: string[]
  conExtremos: boolean
  onDestacar: (clave: string, destacado: boolean) => void
  onExtremos: (visibles: boolean) => void
  onIrA: (t: number) => void
  onVolver: () => void
}) {
  const conUnidad = (valorSI: number, clase: ClaseUnidad) =>
    `${numeroLatex(sinRuido(valorSI) * factorDe(clase, unidades), 4)}\\ ${unitToLatex(unidades[clase])}`
  const longitud = (valorSI: number) => numeroLatex(sinRuido(valorSI) * factorDe('length', unidades), 4)
  const [x0, y0] = [m.posicion('x', m.t0), m.posicion('y', m.t0)]
  const [xf, yf] = [m.posicion('x', m.tf), m.posicion('y', m.tf)]
  const extremos = m.extremosLocales('y')
  const posicionEn = (t: number) =>
    `(x,\\ y) = (${longitud(m.posicion('x', t))};\\ ${longitud(m.posicion('y', t))})\\ ${unitToLatex(unidades.length)}`
  const resumen: [string, string][] = [
    ['Duración', `t_f - t_0 = ${conUnidad(m.tf - m.t0, 'time')}`],
    ['Desplazamiento horizontal', `x_f - x_0 = ${conUnidad(xf - x0, 'length')}`],
    ['Desplazamiento vertical', `y_f - y_0 = ${conUnidad(yf - y0, 'length')}`],
    ['Altura máxima', `y_{\\text{máx}} = ${conUnidad(m.extremos('y')[1], 'length')}`],
  ]

  return (
    <div className="space-y-4">
      <Encabezado colores={colores} onVolver={onVolver}>
        Recorrido del cuerpo {nombre}
      </Encabezado>

      <dl className="space-y-1.5">
        {resumen.map(([titulo, math]) => (
          <div key={titulo}>
            <dt className="text-xs text-neutral-500 dark:text-neutral-400">{titulo}</dt>
            <dd className="text-sm text-neutral-800 dark:text-neutral-200">
              <InlineMath math={math} />
            </dd>
          </div>
        ))}
      </dl>

      <div className={`space-y-2 ${SEPARADOR}`}>
        <Casilla marcada={conExtremos} onCambiar={onExtremos}>
          Máximos y mínimos locales de altura
        </Casilla>
        {extremos.length === 0 ? (
          <p className="text-xs text-neutral-500 dark:text-neutral-400">No tiene: la altura solo sube o solo baja.</p>
        ) : (
          <>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Se marcan en la escena como puntos: pasá el mouse por encima de uno para ver sus coordenadas.
            </p>
            {extremos.map((e) => (
              <div
                key={e.t}
                className="flex items-start justify-between gap-2 rounded-md border border-neutral-200 px-2.5 py-2 dark:border-neutral-800"
              >
                <div className="min-w-0 space-y-0.5 text-sm text-neutral-700 dark:text-neutral-300">
                  <p className="font-medium text-neutral-800 dark:text-neutral-200">
                    {e.tipo === 'maximo' ? 'Máximo' : 'Mínimo'}
                  </p>
                  <div>
                    <InlineMath math={`t = ${conUnidad(e.t, 'time')}`} />
                  </div>
                  <div>
                    <InlineMath math={posicionEn(e.t)} />
                  </div>
                </div>
                <BotonIr onIr={() => onIrA(e.t)} />
              </div>
            ))}
          </>
        )}
      </div>

      <div className={`space-y-2 ${SEPARADOR}`}>
        <p className={SUBTITULO}>Puntos del recorrido</p>
        <p className="text-xs text-neutral-500 dark:text-neutral-400">
          Marcá un punto para verlo en la escena con sus coordenadas.
        </p>
        {puntosDelRecorrido(m).map((p) => {
          const vx = sinRuido(m.velocidad('x', p.t))
          const vy = sinRuido(m.velocidad('y', p.t))
          const angulo = (Math.atan2(vy, vx) * 180) / Math.PI
          const marcado = destacados.includes(p.clave)
          return (
            <div
              key={p.clave}
              className={`rounded-md border px-2.5 py-2 transition ${
                marcado ? 'border-sky-300 dark:border-sky-700' : 'border-neutral-200 dark:border-neutral-800'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <label className="flex min-w-0 items-center gap-2 text-sm font-medium text-neutral-800 dark:text-neutral-200">
                  <input
                    type="checkbox"
                    checked={marcado}
                    onChange={(e) => onDestacar(p.clave, e.target.checked)}
                    aria-label={`Mostrar ${p.titulo.toLowerCase()} en la escena`}
                    className="h-4 w-4 shrink-0 accent-sky-600"
                  />
                  <span className="truncate">{p.titulo}</span>
                </label>
                <BotonIr onIr={() => onIrA(p.t)} />
              </div>
              <div className="mt-1 space-y-0.5 pl-6 text-sm text-neutral-700 dark:text-neutral-300">
                <div>
                  <InlineMath math={`${p.simboloT} = ${conUnidad(p.t, 'time')}`} />
                </div>
                <div>
                  <InlineMath math={posicionEn(p.t)} />
                </div>
                <div>
                  <InlineMath
                    math={`|v| = ${conUnidad(Math.hypot(vx, vy), 'speed')},\\ ${numeroLatex(angulo, 3)}^\\circ`}
                  />
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
