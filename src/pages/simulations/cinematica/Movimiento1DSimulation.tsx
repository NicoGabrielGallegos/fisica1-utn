import { useMemo, useRef, useState } from 'react'
import FunctionChart, { type SerieGrafico } from '../../../components/FunctionChart'
import { COLORES_CUERPOS } from '../../../components/escena/coloresCuerpos'
import Escena from '../../../components/escena/Escena'
import Lecturas, { type Lectura } from '../../../components/escena/Lecturas'
import { useHistorial } from '../../../hooks/useHistorial'
import { useReloj } from '../../../hooks/useReloj'
import { resolverCuerpo } from '../../../lib/cinematica/motor'
import { movimientoDe, type Movimiento, type TramoCompleto } from '../../../lib/cinematica/movimiento'
import type { Notacion } from '../../../lib/cinematica/notacion'
import { datosDePlanilla, escribirCelda, type Celda, type Planilla } from '../../../lib/cinematica/planilla'
import { numeroLatex } from '../../../lib/formato'
import { unitToLatex } from '../../../lib/units'
import CajaCalculo from './CajaCalculo'
import CajaDatos from './CajaDatos'
import {
  CAJA,
  estadoDe,
  MAXIMO_CUERPOS,
  modeloDe,
  NOMBRES,
  ROTULO,
  subindiceTexto,
  type CuerpoSim,
  type Modelo,
} from './comun'
import ControlesReloj from './ControlesReloj'
import { EJEMPLOS_1D } from './ejemplos1D'
import ListaCuerpos, { PestaniasCuerpos } from './ListaCuerpos'
import Pista1D, { type CuerpoEnPista } from './Pista1D'
import { proporcionParaCarriles } from './pista'
import { factorDe, UNIDADES_SI, type ClaseUnidad, type Unidades } from './unidades'

const EJES = ['x'] as const
/** Longest arrow on screen, SVG units: the fastest body's velocity / the largest acceleration. */
const FLECHA_V_MAXIMA = 60
const FLECHA_A_MAXIMA = 40

/** Where each instant falls, merging those at the same spot (x₀ = x_f in a round trip). */
function instantesDe(m: Movimiento): { x: number; etiqueta: string }[] {
  const n = m.tramos.length
  const puntos = [m.tramos[0].ejes.x!.x0, ...m.tramos.map((t) => posicionAlFinal(t))]
  const [min, max] = m.extremos('x')
  const tolerancia = 1e-6 * Math.max(1, max - min)
  const grupos: { x: number; subs: string[] }[] = []
  puntos.forEach((x, i) => {
    const grupo = grupos.find((g) => Math.abs(g.x - x) <= tolerancia)
    if (grupo) grupo.subs.push(subindiceTexto(i, n))
    else grupos.push({ x, subs: [subindiceTexto(i, n)] })
  })
  return grupos.map((g) => ({ x: g.x, etiqueta: g.subs.map((s) => `x${s}`).join(' = ') }))
}

function posicionAlFinal(t: TramoCompleto): number {
  const e = t.ejes.x!
  const s = t.tf - t.t0
  return e.x0 + e.v0 * s + 0.5 * e.a * s * s
}

export default function Movimiento1DSimulation() {
  const historial = useHistorial<Modelo>(modeloDe(EJEMPLOS_1D[0].cuerpos))
  const { cuerpos } = historial.estado
  const [seleccionadoId, setSeleccionadoId] = useState(cuerpos[0].id)
  const [unidades, setUnidades] = useState<Unidades>(UNIDADES_SI)
  const [ejemploId, setEjemploId] = useState(EJEMPLOS_1D[0].id)
  const siguienteId = useRef(10)

  const resueltos = useMemo(
    () =>
      cuerpos.map((c) => {
        const resolucion = resolverCuerpo(datosDePlanilla(c.planilla, EJES))
        const movimiento = movimientoDe(resolucion, EJES)
        return { ...c, resolucion, movimiento, colores: COLORES_CUERPOS[c.color], estado: estadoDe(resolucion, movimiento) }
      }),
    [cuerpos],
  )
  const completos = resueltos.filter((r) => r.movimiento !== null) as ((typeof resueltos)[number] & {
    movimiento: Movimiento
  })[]
  const seleccionado = resueltos.find((r) => r.id === seleccionadoId) ?? resueltos[0]
  const variosCuerpos = cuerpos.length > 1
  const sub = (nombre: string) => (variosCuerpos ? `_{\\text{${nombre}}}` : '')

  // --- Time ---------------------------------------------------------------------

  const tInicio = completos.length > 0 ? Math.min(...completos.map((r) => r.movimiento.t0)) : 0
  const tFinCalculado = completos.length > 0 ? Math.max(...completos.map((r) => r.movimiento.tf)) : 1
  const tFin = tFinCalculado > tInicio ? tFinCalculado : tInicio + 1
  const reloj = useReloj(tInicio, tFin)
  const { t } = reloj

  // --- Units ----------------------------------------------------------------------

  const f = (clase: ClaseUnidad) => factorDe(clase, unidades)
  const u = (clase: ClaseUnidad) => unitToLatex(unidades[clase])
  const conUnidad = (valorSI: number, clase: ClaseUnidad, cifras = 4) =>
    `${numeroLatex(valorSI * f(clase), cifras)}\\ ${u(clase)}`

  // --- Model changes --------------------------------------------------------------

  function actualizarCuerpo(id: string, cambio: (c: CuerpoSim) => CuerpoSim, clave: string | null) {
    historial.registrar((m) => ({ cuerpos: m.cuerpos.map((c) => (c.id === id ? cambio(c) : c)) }), clave)
  }

  function cambiarPlanilla(id: string, cambio: (p: Planilla) => Planilla, clave: string | null) {
    actualizarCuerpo(id, (c) => ({ ...c, planilla: cambio(c.planilla) }), clave)
  }

  function cambiarCelda(id: string, celda: Celda, valor: number | undefined, clave: string | null) {
    cambiarPlanilla(id, (p) => escribirCelda(p, celda, valor), clave === null ? null : `${id}-${clave}`)
  }

  function agregarTramo(id: string) {
    const r = resueltos.find((c) => c.id === id)
    const ultimo = r?.resolucion.tramos.at(-1)?.dt
    const dt = ultimo !== undefined && ultimo > 0 ? ultimo : 2
    cambiarPlanilla(id, (p) => ({ ...p, tramos: [...p.tramos, { datos: { ax: 0, dt } }] }), null)
  }

  function quitarTramo(id: string, k: number) {
    cambiarPlanilla(id, (p) => ({ ...p, tramos: p.tramos.filter((_, i) => i !== k) }), null)
  }

  function elegirRaiz(id: string, k: number, raiz: number) {
    cambiarPlanilla(id, (p) => ({ ...p, tramos: p.tramos.map((tr, i) => (i === k ? { ...tr, raiz } : tr)) }), null)
  }

  function agregarCuerpo() {
    if (cuerpos.length >= MAXIMO_CUERPOS) return
    const color = COLORES_CUERPOS.findIndex((_, i) => !cuerpos.some((c) => c.color === i))
    const nombre = NOMBRES.find((n) => !cuerpos.some((c) => c.nombre === n))!
    // It comes the other way, from the far end of what's on screen.
    const [, xMax] = rangoX
    const duracion = tFin - tInicio
    const planilla: Planilla = {
      inicio: {
        t: tInicio,
        x: Number(xMax.toPrecision(3)),
        vx: Number((-(xMax - rangoX[0]) / duracion / 2).toPrecision(2)) || -1,
      },
      tramos: [{ datos: { ax: 0, dt: duracion } }],
    }
    const id = `cuerpo-${siguienteId.current++}`
    historial.registrar((m) => ({ cuerpos: [...m.cuerpos, { id, nombre, color, planilla }] }), null)
    setSeleccionadoId(id)
  }

  function quitarCuerpo(id: string) {
    if (cuerpos.length <= 1) return
    historial.registrar((m) => ({ cuerpos: m.cuerpos.filter((c) => c.id !== id) }), null)
    if (id === seleccionadoId) setSeleccionadoId(cuerpos.find((c) => c.id !== id)!.id)
  }

  function cargarEjemplo(id: string) {
    const ejemplo = EJEMPLOS_1D.find((e) => e.id === id)
    if (!ejemplo) return
    setEjemploId(id)
    const modelo = modeloDe(ejemplo.cuerpos)
    historial.registrar(() => modelo, null)
    setSeleccionadoId(modelo.cuerpos[0].id)
    reloj.irA(Math.min(...ejemplo.cuerpos.map((c) => c.inicio.t ?? 0)))
  }

  // --- Scene ----------------------------------------------------------------------

  const extremos = completos.flatMap((r) => r.movimiento.extremos('x'))
  const rangoX: [number, number] = extremos.length > 0 ? [Math.min(...extremos), Math.max(...extremos)] : [0, 10]
  const ancho = rangoX[1] - rangoX[0]
  const margen = ancho > 0 ? 0.1 * ancho : Math.max(1, 0.1 * Math.abs(rangoX[0]))
  const contenido = { xMin: rangoX[0] - margen, xMax: rangoX[1] + margen, yMin: 0, yMax: 0 }

  const velocidades = completos.flatMap((r) =>
    r.movimiento.tramos.flatMap((tr) => {
      const e = tr.ejes.x!
      return [Math.abs(e.v0), Math.abs(e.v0 + e.a * (tr.tf - tr.t0))]
    }),
  )
  const aceleraciones = completos.flatMap((r) => r.movimiento.tramos.map((tr) => Math.abs(tr.ejes.x!.a)))
  const vMaxima = Math.max(0, ...velocidades)
  const aMaxima = Math.max(0, ...aceleraciones)

  const enPista: CuerpoEnPista[] = completos.map((r) => ({
    id: r.id,
    nombre: r.nombre,
    color: r.colores,
    movimiento: r.movimiento,
    instantes: instantesDe(r.movimiento),
    inicioArrastrable: r.planilla.inicio.x !== undefined,
    seleccionado: variosCuerpos && r.id === seleccionado.id,
  }))

  const lecturas: Lectura[] = [
    { id: 't', nombre: 'Tiempo', math: `t = ${conUnidad(t, 'time', 3)}` },
    ...resueltos.map((r, i): Lectura => {
      const m = r.movimiento
      return {
        id: r.id,
        nombre: `Cuerpo ${r.nombre}`,
        muestra: variosCuerpos ? r.colores.muestra : undefined,
        separador: i === 0,
        math: m
          ? `x${sub(r.nombre)} = ${conUnidad(m.posicion('x', t), 'length')},\\quad v${sub(r.nombre)} = ${conUnidad(m.velocidad('x', t), 'speed')}`
          : `\\text{${variosCuerpos ? `${r.nombre}: ` : ''}${r.estado}}`,
      }
    }),
  ]

  // --- Side panel -----------------------------------------------------------------

  const panel = (
    <div className="space-y-5">
      <ListaCuerpos
        cuerpos={resueltos}
        seleccionadoId={seleccionado.id}
        puedeAgregar={cuerpos.length < MAXIMO_CUERPOS}
        onSeleccionar={setSeleccionadoId}
        onQuitar={quitarCuerpo}
        onAgregar={agregarCuerpo}
      />

      <label className="block">
        <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Ejemplos</span>
        <select
          value={ejemploId}
          onChange={(e) => cargarEjemplo(e.target.value)}
          className="mt-1 block w-full rounded-md border border-neutral-300 bg-white px-2 py-2 text-sm text-neutral-700 dark:border-neutral-600 dark:bg-neutral-900 dark:text-neutral-300"
        >
          {EJEMPLOS_1D.map((e) => (
            <option key={e.id} value={e.id}>
              {e.nombre}
            </option>
          ))}
        </select>
      </label>

      <p className="text-xs text-neutral-500 dark:text-neutral-400">
        Las marcas bajo cada carril son las posiciones donde empieza y termina cada tramo.
      </p>
    </div>
  )

  // --- Charts -------------------------------------------------------------------

  const ft = f('time')
  type Magnitud = 'x' | 'v' | 'a'
  const CLASE: Record<Magnitud, ClaseUnidad> = { x: 'length', v: 'speed', a: 'acceleration' }
  function seriesDe(magnitud: Magnitud): SerieGrafico[] {
    const fy = f(CLASE[magnitud])
    return completos.map((r) => ({
      color: r.colores.grafico,
      nombre: `${magnitud}${sub(r.nombre)}`,
      piezas: r.movimiento.tramos
        .filter((tr) => tr.tf > tr.t0)
        .map((tr) => {
          const { x0, v0, a } = tr.ejes.x!
          const valor = (s: number) =>
            magnitud === 'x' ? x0 + v0 * s + 0.5 * a * s * s : magnitud === 'v' ? v0 + a * s : a
          return { fn: (T: number) => valor(T / ft - tr.t0) * fy, domain: [tr.t0 * ft, tr.tf * ft] as [number, number] }
        }),
    }))
  }
  const guias = [...new Set(completos.flatMap((r) => r.movimiento.cambios))].map((c) => c * ft)
  const GRAFICOS: { magnitud: Magnitud; titulo: string }[] = [
    { magnitud: 'x', titulo: 'Posición en función del tiempo' },
    { magnitud: 'v', titulo: 'Velocidad en función del tiempo' },
    { magnitud: 'a', titulo: 'Aceleración en función del tiempo' },
  ]

  // --- Selected body ----------------------------------------------------------------

  const notacion: Notacion = { nTramos: seleccionado.planilla.tramos.length, conEje: false }
  const nombreSeleccionado = variosCuerpos ? ` del cuerpo ${seleccionado.nombre}` : ''

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          Cada cuerpo se mueve sobre su carril · arrastrá el punto hueco para cambiar la posición inicial · tocá un cuerpo
          para editar sus datos
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-500 dark:text-neutral-400">
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-5 rounded bg-green-600 dark:bg-green-400" aria-hidden /> Velocidad
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-5 rounded bg-red-600 dark:bg-red-400" aria-hidden /> Aceleración
          </span>
        </p>
        <div className="mt-3">
          <Escena
            contenido={contenido}
            proporcionMinima={proporcionParaCarriles(cuerpos.length)}
            proporcionMaxima={Math.max(0.36, proporcionParaCarriles(cuerpos.length))}
            soloEjeX
            anchoMaximo={1e6}
            ariaLabel={`Pista con ${cuerpos.length === 1 ? 'un cuerpo' : `${cuerpos.length} cuerpos`} en movimiento`}
            panel={panel}
            superpuesto={<Lecturas lecturas={lecturas} />}
            ayuda="Ctrl+Z deshace y Ctrl+Y rehace"
          >
            <Pista1D
              cuerpos={enPista}
              t={t}
              pixelesPorVelocidad={vMaxima > 0 ? FLECHA_V_MAXIMA / vMaxima : 0}
              pixelesPorAceleracion={aMaxima > 0 ? FLECHA_A_MAXIMA / aMaxima : 0}
              onMoverInicio={(id, x) => cambiarCelda(id, { instante: 0, campo: 'x' }, x, 'arrastre-inicio')}
              onSeleccionar={setSeleccionadoId}
            />
          </Escena>
        </div>

        <ControlesReloj
          reloj={reloj}
          inicio={tInicio}
          fin={tFin}
          habilitado={completos.length > 0}
          tLatex={`t = ${conUnidad(t, 'time', 3)}`}
        />
      </div>

      <CajaDatos
        ejes={EJES}
        nombre={nombreSeleccionado}
        planilla={seleccionado.planilla}
        resolucion={seleccionado.resolucion}
        unidades={unidades}
        pestanias={
          variosCuerpos && (
            <PestaniasCuerpos cuerpos={resueltos} seleccionadoId={seleccionado.id} onSeleccionar={setSeleccionadoId} />
          )
        }
        onUnidad={(clase, unidad) => setUnidades({ ...unidades, [clase]: unidad })}
        onCambiar={(celda, valor, clave) => cambiarCelda(seleccionado.id, celda, valor, clave)}
        onAgregarTramo={() => agregarTramo(seleccionado.id)}
        onQuitarTramo={(k) => quitarTramo(seleccionado.id, k)}
        onRaiz={(k, i) => elegirRaiz(seleccionado.id, k, i)}
      />

      <div className={CAJA}>
        <h2 className={ROTULO}>Gráficos</h2>
        {completos.length === 0 ? (
          <p className="mt-3 text-sm text-neutral-600 dark:text-neutral-400">
            Completá los datos de algún cuerpo para ver sus gráficos.
          </p>
        ) : (
          <div className="mt-3 space-y-6">
            {GRAFICOS.map(({ magnitud, titulo }) => (
              <div key={magnitud}>
                <p className="mb-2 text-sm text-neutral-600 dark:text-neutral-400">{titulo}</p>
                <FunctionChart
                  series={seriesDe(magnitud)}
                  guias={guias}
                  instante={t * ft}
                  xUnit={u('time')}
                  ySymbol={magnitud}
                  yUnit={u(CLASE[magnitud])}
                />
              </div>
            ))}
          </div>
        )}
      </div>

      <CajaCalculo nombre={nombreSeleccionado} resolucion={seleccionado.resolucion} notacion={notacion} />
    </div>
  )
}
