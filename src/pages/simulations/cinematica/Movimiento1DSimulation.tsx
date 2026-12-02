import { useMemo, useRef, useState, type ReactNode } from 'react'
import { BlockMath, InlineMath } from 'react-katex'
import FunctionChart, { type SerieGrafico } from '../../../components/FunctionChart'
import Slider from '../../../components/controles/Slider'
import { COLORES_CUERPOS } from '../../../components/escena/coloresCuerpos'
import Escena from '../../../components/escena/Escena'
import Lecturas, { type Lectura } from '../../../components/escena/Lecturas'
import { useHistorial } from '../../../hooks/useHistorial'
import { useReloj } from '../../../hooks/useReloj'
import { formulaLatex } from '../../../lib/cinematica/formulas'
import { resolverCuerpo, type Problema } from '../../../lib/cinematica/motor'
import { movimientoDe, type Movimiento, type TramoCompleto } from '../../../lib/cinematica/movimiento'
import { simboloDe, variableDeMarcador, type Notacion } from '../../../lib/cinematica/notacion'
import { pasoLatex } from '../../../lib/cinematica/pasos'
import {
  celdaDeVariable,
  claveCelda,
  datosDePlanilla,
  escribirCelda,
  variableDeCelda,
  type Celda,
  type Planilla,
} from '../../../lib/cinematica/planilla'
import { numeroLatex } from '../../../lib/formato'
import { unitToLatex } from '../../../lib/units'
import { EJEMPLOS_1D, type Ejemplo1D } from './ejemplos1D'
import Pista1D, { type CuerpoEnPista } from './Pista1D'
import PlanillaDatos from './PlanillaDatos'
import { proporcionParaCarriles } from './pista'
import { factorDe, UNIDADES_SI, type ClaseUnidad, type Unidades } from './unidades'

interface CuerpoSim {
  id: string
  nombre: string
  /** Index into COLORES_CUERPOS. */
  color: number
  planilla: Planilla
}

/** The part of the state that undo/redo covers. */
interface Modelo {
  cuerpos: CuerpoSim[]
}

const NOMBRES = ['A', 'B', 'C', 'D']
const MAXIMO_CUERPOS = NOMBRES.length
const VELOCIDADES_RELOJ = [0.1, 0.25, 0.5, 1, 2, 5, 10, 50]
/** Longest arrow on screen, SVG units: the fastest body's velocity / the largest acceleration. */
const FLECHA_V_MAXIMA = 60
const FLECHA_A_MAXIMA = 40

const CAJA = 'rounded-lg border border-neutral-200 p-5 dark:border-neutral-700'
const ROTULO = 'text-xs font-semibold tracking-wide text-neutral-500 uppercase dark:text-neutral-400'

function modeloDeEjemplo(ejemplo: Ejemplo1D): Modelo {
  return {
    cuerpos: ejemplo.cuerpos.map((planilla, i) => ({ id: `cuerpo-${i + 1}`, nombre: NOMBRES[i], color: i, planilla })),
  }
}

const SUBINDICES = '₀₁₂₃₄₅₆₇₈₉'

/** Plain-text subscript of instant i ("₀", "₁"… or "f" with a single segment), for SVG labels. */
function subindiceTexto(i: number, nTramos: number): string {
  if (nTramos === 1) return i === 0 ? '₀' : 'f'
  return String(i)
    .split('')
    .map((d) => SUBINDICES[Number(d)])
    .join('')
}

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
      switch (p.motivo) {
        case 'no-alcanza':
          return `${tramo}el cuerpo nunca llega a esa posición con esa velocidad y esa aceleración.`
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

/** Cells to highlight for a problem. */
function celdasDe(p: Problema): string[] {
  switch (p.tipo) {
    case 'contradiccion':
      return p.variables.map((v) => claveCelda(celdaDeVariable(v)))
    case 'tiempo-negativo':
      return [claveCelda({ tramo: p.tramo, campo: 'dt' })]
    case 'sin-solucion':
      return []
  }
}

function IconoPlay({ pausa }: { pausa: boolean }) {
  return (
    <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor" aria-hidden>
      {pausa ? <path d="M4 3h3v10H4zM9 3h3v10H9z" /> : <path d="M4 2.5v11l9-5.5z" />}
    </svg>
  )
}

export default function Movimiento1DSimulation() {
  const historial = useHistorial<Modelo>(modeloDeEjemplo(EJEMPLOS_1D[0]))
  const { cuerpos } = historial.estado
  const [seleccionadoId, setSeleccionadoId] = useState(cuerpos[0].id)
  const [unidades, setUnidades] = useState<Unidades>(UNIDADES_SI)
  const [ejemploId, setEjemploId] = useState(EJEMPLOS_1D[0].id)
  const siguienteId = useRef(10)

  const resueltos = useMemo(
    () =>
      cuerpos.map((c) => {
        const resolucion = resolverCuerpo(datosDePlanilla(c.planilla))
        return { ...c, resolucion, movimiento: movimientoDe(resolucion, ['x']), colores: COLORES_CUERPOS[c.color] }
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
    cambiarPlanilla(id, (p) => ({ ...p, tramos: [...p.tramos, { datos: { a: 0, dt } }] }), null)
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
      inicio: { t: tInicio, x: Number(xMax.toPrecision(3)), v: Number((-(xMax - rangoX[0]) / duracion / 2).toPrecision(2)) || -1 },
      tramos: [{ datos: { a: 0, dt: duracion } }],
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
    const modelo = modeloDeEjemplo(ejemplo)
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

  const velocidades = completos.flatMap((r) => r.movimiento.tramos.flatMap((tr) => {
    const e = tr.ejes.x!
    return [Math.abs(e.v0), Math.abs(e.v0 + e.a * (tr.tf - tr.t0))]
  }))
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
          : `\\text{${variosCuerpos ? `${r.nombre}: ` : ''}${r.resolucion.problemas.length > 0 ? 'datos incompatibles' : 'faltan datos'}}`,
      }
    }),
  ]

  // --- Side panel -----------------------------------------------------------------

  const panel = (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Cuerpos</p>
        <div className="mt-2 space-y-1">
          {resueltos.map((r) => {
            const estado = r.movimiento ? null : r.resolucion.problemas.length > 0 ? 'datos incompatibles' : 'faltan datos'
            const activo = r.id === seleccionado.id
            return (
              <div
                key={r.id}
                className={`flex items-center gap-2 rounded-md border px-2 py-1.5 text-sm transition ${
                  activo
                    ? 'border-sky-400 bg-sky-50 dark:border-sky-600 dark:bg-sky-950/40'
                    : 'border-transparent hover:bg-neutral-100 dark:hover:bg-neutral-800/60'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSeleccionadoId(r.id)}
                  aria-pressed={activo}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left text-neutral-700 dark:text-neutral-300"
                >
                  <span className={`h-3 w-3 shrink-0 rounded-sm ${r.colores.muestra}`} aria-hidden />
                  <span className="font-medium">Cuerpo {r.nombre}</span>
                  {estado && <span className="truncate text-xs text-amber-700 dark:text-amber-400">{estado}</span>}
                </button>
                {cuerpos.length > 1 && (
                  <button
                    type="button"
                    onClick={() => quitarCuerpo(r.id)}
                    aria-label={`Quitar el cuerpo ${r.nombre}`}
                    title="Quitar este cuerpo"
                    className="rounded px-1 text-neutral-400 transition hover:text-red-600 dark:text-neutral-500 dark:hover:text-red-400"
                  >
                    ×
                  </button>
                )}
              </div>
            )
          })}
          <button
            type="button"
            onClick={agregarCuerpo}
            disabled={cuerpos.length >= MAXIMO_CUERPOS}
            className="w-full rounded-md border border-dashed border-neutral-300 px-3 py-1.5 text-sm text-neutral-600 transition hover:border-sky-400 hover:text-sky-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-neutral-600 dark:text-neutral-400 dark:hover:border-sky-500 dark:hover:text-sky-400"
          >
            + Agregar cuerpo
          </button>
        </div>
      </div>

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

  // --- Selected body: problems and steps ------------------------------------------

  const notacion: Notacion = { nTramos: seleccionado.planilla.tramos.length, conEje: false }
  const problemas = seleccionado.resolucion.problemas
  const celdasConProblema = new Set(problemas.flatMap(celdasDe))
  const faltan = [
    ...new Map(
      seleccionado.resolucion.faltan.map((v) => {
        const celda = celdaDeVariable(v)
        return [claveCelda(celda), simboloDe(variableDeCelda(celda), notacion)] as const
      }),
    ).values(),
  ]
  const pasos = seleccionado.resolucion.pasos
    .map((p) => pasoLatex(p, seleccionado.resolucion.tramos, notacion))
    .filter((p): p is string => p !== null)
  const nombreSeleccionado = variosCuerpos ? ` del cuerpo ${seleccionado.nombre}` : ''

  const pestanias = variosCuerpos && (
    <div className="flex flex-wrap gap-1.5">
      {resueltos.map((r) => (
        <button
          key={r.id}
          type="button"
          aria-pressed={r.id === seleccionado.id}
          onClick={() => setSeleccionadoId(r.id)}
          className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-sm transition ${
            r.id === seleccionado.id
              ? 'border-sky-600 bg-sky-600 text-white'
              : 'border-neutral-300 text-neutral-700 hover:border-sky-400 dark:border-neutral-600 dark:text-neutral-300'
          }`}
        >
          <span className={`h-2.5 w-2.5 rounded-sm ${r.colores.muestra}`} aria-hidden />
          {r.nombre}
        </button>
      ))}
    </div>
  )

  return (
    <div className="space-y-6">
      <div className={CAJA}>
        <h2 className={ROTULO}>Pista</h2>
        <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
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
            proporcionMaxima={Math.max(0.5, proporcionParaCarriles(cuerpos.length))}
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

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={reloj.alternar}
            disabled={completos.length === 0}
            aria-label={reloj.reproduciendo ? 'Pausar' : 'Reproducir'}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-600 text-white transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <IconoPlay pausa={reloj.reproduciendo} />
          </button>
          <div className="min-w-40 flex-1">
            <Slider value={t} min={tInicio} max={tFin} onChange={reloj.irA} ariaLabel="Tiempo" />
          </div>
          <span className="w-28 text-sm text-neutral-700 tabular-nums dark:text-neutral-300">
            <InlineMath math={`t = ${conUnidad(t, 'time', 3)}`} />
          </span>
          <label className="flex items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400">
            Velocidad
            <select
              value={reloj.velocidad}
              onChange={(e) => reloj.setVelocidad(Number(e.target.value))}
              className="rounded-md border border-neutral-300 bg-white px-2 py-1.5 text-sm text-neutral-700 dark:border-neutral-600 dark:bg-neutral-900 dark:text-neutral-300"
            >
              {VELOCIDADES_RELOJ.map((v) => (
                <option key={v} value={v}>
                  ×{v}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className={CAJA}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className={ROTULO}>Datos{nombreSeleccionado}</h2>
            <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
              Con el candado cerrado el valor es un dato; abierto, lo calcula el simulador.
            </p>
          </div>
          {pestanias}
        </div>
        <div className="mt-4">
          <PlanillaDatos
            planilla={seleccionado.planilla}
            resolucion={seleccionado.resolucion}
            unidades={unidades}
            celdasConProblema={celdasConProblema}
            onUnidad={(clase, unidad) => setUnidades({ ...unidades, [clase]: unidad })}
            onCambiar={(celda, valor, clave) => cambiarCelda(seleccionado.id, celda, valor, clave)}
            onAgregarTramo={() => agregarTramo(seleccionado.id)}
            onQuitarTramo={(k) => quitarTramo(seleccionado.id, k)}
            onRaiz={(k, i) => elegirRaiz(seleccionado.id, k, i)}
          />
        </div>
        {(problemas.length > 0 || faltan.length > 0) && (
          <div className="mt-4 space-y-2">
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
                Con estos datos no se puede calcular <InlineMath math={faltan.join(',\\ ')} />. Fijá algún otro valor
                (tocá su candado).
              </p>
            )}
          </div>
        )}
      </div>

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

      <div className={CAJA}>
        <h2 className={ROTULO}>Cálculo{nombreSeleccionado}</h2>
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
    </div>
  )
}
