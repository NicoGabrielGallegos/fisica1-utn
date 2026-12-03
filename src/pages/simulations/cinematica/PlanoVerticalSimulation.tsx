import { useEffect, useMemo, useRef, useState } from 'react'
import FunctionChart, { type SerieGrafico } from '../../../components/FunctionChart'
import { COLORES_CUERPOS } from '../../../components/escena/coloresCuerpos'
import type { Punto } from '../../../components/escena/contexto'
import Escena from '../../../components/escena/Escena'
import Lecturas, { type Lectura } from '../../../components/escena/Lecturas'
import { useHistorial } from '../../../hooks/useHistorial'
import { useReloj } from '../../../hooks/useReloj'
import { resolverCuerpo, type Eje } from '../../../lib/cinematica/motor'
import { movimientoDe, type Movimiento } from '../../../lib/cinematica/movimiento'
import type { Notacion } from '../../../lib/cinematica/notacion'
import NumberField from '../../../components/controles/NumberField'
import UnitSelect from '../../../components/controles/UnitSelect'
import {
  celdasDeProblema,
  datosDePlanilla,
  escribirCelda,
  type Celda,
  type Planilla,
} from '../../../lib/cinematica/planilla'
import { numeroLatex } from '../../../lib/formato'
import { unitToLatex } from '../../../lib/units'
import CajaCalculo from './CajaCalculo'
import {
  CAJA,
  estadoDe,
  MAXIMO_CUERPOS,
  modeloDe,
  NOMBRES,
  puntosDelRecorrido,
  ROTULO,
  sinRuido,
  subindiceTexto,
  VISIBLES_INICIALES,
  type CuerpoSim,
  type Modelo,
  type Visibles,
} from './comun'
import ControlesReloj from './ControlesReloj'
import { EJEMPLOS_PLANO, type EjemploPlano } from './ejemplosPlano'
import EscenaPlano, { type CuerpoEnPlano } from './EscenaPlano'
import ListaCuerpos from './ListaCuerpos'
import { PanelCuerpo, PanelRecorrido } from './PanelesCuerpo'
import { factorDe, NOMBRE_CLASE, UNIDADES_SI, type ClaseUnidad, type Unidades } from './unidades'

const EJES = ['x', 'y'] as const

/** Gravities to pick from, m/s². Any other value goes in as a custom one. */
const GRAVEDADES = [
  { id: 'tierra', nombre: 'Tierra', g: 9.8 },
  { id: 'tierra-981', nombre: 'Tierra', g: 9.81 },
  { id: 'tierra-10', nombre: 'Tierra (redondeada)', g: 10 },
  { id: 'luna', nombre: 'Luna', g: 1.62 },
  { id: 'marte', nombre: 'Marte', g: 3.71 },
  { id: 'venus', nombre: 'Venus', g: 8.87 },
  { id: 'jupiter', nombre: 'Júpiter', g: 24.79 },
]
const PERSONALIZADA = 'personalizada'

/** The undoable state: the bodies and the gravity their segments were set up with. */
interface ModeloPlano extends Modelo {
  g: number
}

function modeloDeEjemplo(ejemplo: EjemploPlano, g: number): ModeloPlano {
  return { ...modeloDe(ejemplo.cuerpos(g)), g }
}

/** Three significant figures: enough for a value set by dragging. */
function redondear(v: number): number {
  return Math.abs(v) < 1e-9 ? 0 : Number(v.toPrecision(3))
}

const formatoCorto = new Intl.NumberFormat('es-AR', { maximumSignificantDigits: 3 })

/** Where each instant falls, merging those at the same spot (a body thrown up lands where it started). */
function instantesDe(m: Movimiento): CuerpoEnPlano['instantes'] {
  const n = m.tramos.length
  const puntos: Punto[] = [m.t0, ...m.tramos.map((tr) => tr.tf)].map((t) => [m.posicion('x', t), m.posicion('y', t)])
  const [xMin, xMax] = m.extremos('x')
  const [yMin, yMax] = m.extremos('y')
  const tolerancia = 1e-6 * Math.max(1, xMax - xMin, yMax - yMin)
  const grupos: { punto: Punto; subs: string[] }[] = []
  puntos.forEach((p, i) => {
    const grupo = grupos.find((g) => Math.hypot(g.punto[0] - p[0], g.punto[1] - p[1]) <= tolerancia)
    if (grupo) grupo.subs.push(subindiceTexto(i, n))
    else grupos.push({ punto: p, subs: [subindiceTexto(i, n)] })
  })
  return grupos.map((g) => ({ punto: g.punto, etiqueta: g.subs.map((s) => `t${s}`).join(' = ') }))
}

export default function PlanoVerticalSimulation() {
  const historial = useHistorial<ModeloPlano>(modeloDeEjemplo(EJEMPLOS_PLANO[0], GRAVEDADES[0].g))
  const { cuerpos, g } = historial.estado
  const [seleccionadoId, setSeleccionadoId] = useState(cuerpos[0].id)
  const [unidades, setUnidades] = useState<Unidades>(UNIDADES_SI)
  const [ejemploId, setEjemploId] = useState(EJEMPLOS_PLANO[0].id)
  /** What the side panel shows: the general controls, or a body's own panel or its path's. */
  const [seleccion, setSeleccion] = useState<{ tipo: 'cuerpo' | 'recorrido'; id: string } | null>(null)
  /** Per body; not undoable (it's how the scene looks, not the problem). */
  const [visibles, setVisibles] = useState<Record<string, Visibles>>({})
  const vistaDe = (id: string) => visibles[id] ?? VISIBLES_INICIALES
  /** Whether the custom-gravity field was chosen, even if its value happens to match a preset. */
  const [gPersonalizada, setGPersonalizada] = useState(false)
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

  // Esc goes back to the general panel.
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSeleccion(null)
    }
    window.addEventListener('keydown', alTeclear)
    return () => window.removeEventListener('keydown', alTeclear)
  }, [])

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
    historial.registrar((m) => ({ ...m, cuerpos: m.cuerpos.map((c) => (c.id === id ? cambio(c) : c)) }), clave)
  }

  function cambiarPlanilla(id: string, cambio: (p: Planilla) => Planilla, clave: string | null) {
    actualizarCuerpo(id, (c) => ({ ...c, planilla: cambio(c.planilla) }), clave)
  }

  function cambiarCelda(id: string, celda: Celda, valor: number | undefined, clave: string | null) {
    cambiarPlanilla(id, (p) => escribirCelda(p, celda, valor), clave === null ? null : `${id}-${clave}`)
  }

  /** Sets a pair of cells of the starting instant at once (a drag moves both coordinates). */
  function cambiarInicio(id: string, campos: ['x', 'y'] | ['vx', 'vy'], [a, b]: Punto, clave: string) {
    cambiarPlanilla(
      id,
      (p) =>
        escribirCelda(
          escribirCelda(p, { instante: 0, campo: campos[0] }, redondear(a)),
          { instante: 0, campo: campos[1] },
          redondear(b),
        ),
      `${id}-${clave}`,
    )
  }

  function cambiarComponente(id: string, campo: 'vx' | 'vy', valor: number) {
    cambiarCelda(id, { instante: 0, campo }, redondear(valor), `arrastre-${campo}`)
  }

  function agregarTramo(id: string) {
    const r = resueltos.find((c) => c.id === id)
    const ultimo = r?.resolucion.tramos.at(-1)?.dt
    const dt = ultimo !== undefined && ultimo > 0 ? redondear(ultimo) : 1
    cambiarPlanilla(id, (p) => ({ ...p, tramos: [...p.tramos, { datos: { ax: 0, ay: -g, dt } }] }), null)
  }

  function quitarTramo(id: string, k: number) {
    cambiarPlanilla(id, (p) => ({ ...p, tramos: p.tramos.filter((_, i) => i !== k) }), null)
  }

  function elegirRaiz(id: string, k: number, raiz: number) {
    cambiarPlanilla(id, (p) => ({ ...p, tramos: p.tramos.map((tr, i) => (i === k ? { ...tr, raiz } : tr)) }), null)
  }

  /** Changes g, and with it every a_y that was −g (accelerations set by hand stay as they are). */
  function cambiarG(nuevo: number, clave: string | null) {
    historial.registrar((m) => {
      const conG = (ay: number | undefined) => (ay !== undefined && Math.abs(ay + m.g) < 1e-9 ? -nuevo : ay)
      return {
        g: nuevo,
        cuerpos: m.cuerpos.map((c) => ({
          ...c,
          planilla: {
            ...c.planilla,
            tramos: c.planilla.tramos.map((tr) =>
              tr.datos.ay === undefined ? tr : { ...tr, datos: { ...tr.datos, ay: conG(tr.datos.ay) } },
            ),
          },
        })),
      }
    }, clave)
  }

  function agregarCuerpo() {
    if (cuerpos.length >= MAXIMO_CUERPOS) return
    const color = COLORES_CUERPOS.findIndex((_, i) => !cuerpos.some((c) => c.color === i))
    const nombre = NOMBRES.find((n) => !cuerpos.some((c) => c.nombre === n))!
    const planilla: Planilla = {
      inicio: { t: tInicio, x: 0, y: 0, vx: 10, vy: 15 },
      tramos: [{ datos: { ax: 0, ay: -g, y: 0 } }],
    }
    const id = `cuerpo-${siguienteId.current++}`
    historial.registrar((m) => ({ ...m, cuerpos: [...m.cuerpos, { id, nombre, color, planilla }] }), null)
    setSeleccionadoId(id)
  }

  function quitarCuerpo(id: string) {
    if (cuerpos.length <= 1) return
    historial.registrar((m) => ({ ...m, cuerpos: m.cuerpos.filter((c) => c.id !== id) }), null)
    if (id === seleccionadoId) setSeleccionadoId(cuerpos.find((c) => c.id !== id)!.id)
    if (seleccion?.id === id) setSeleccion(null)
  }

  function abrirPanel(tipo: 'cuerpo' | 'recorrido', id: string) {
    setSeleccionadoId(id)
    setSeleccion({ tipo, id })
  }

  function cambiarVisibles(id: string, cambio: Partial<Visibles>) {
    setVisibles((v) => ({ ...v, [id]: { ...(v[id] ?? VISIBLES_INICIALES), ...cambio } }))
  }

  function destacar(id: string, clave: string, destacado: boolean) {
    const actuales = vistaDe(id).destacados.filter((c) => c !== clave)
    cambiarVisibles(id, { destacados: destacado ? [...actuales, clave] : actuales })
  }

  function cargarEjemplo(id: string) {
    const ejemplo = EJEMPLOS_PLANO.find((e) => e.id === id)
    if (!ejemplo) return
    setEjemploId(id)
    const modelo = modeloDeEjemplo(ejemplo, g)
    historial.registrar(() => modelo, null)
    setSeleccionadoId(modelo.cuerpos[0].id)
    setSeleccion(null)
    setVisibles({})
    reloj.irA(Math.min(...modelo.cuerpos.map((c) => c.planilla.inicio.t ?? 0)))
  }

  // --- Scene ----------------------------------------------------------------------

  const rango = (eje: Eje): [number, number] => {
    const extremos = completos.flatMap((r) => r.movimiento.extremos(eje))
    return extremos.length > 0 ? [Math.min(...extremos), Math.max(...extremos)] : [0, 10]
  }
  const [xMin, xMax] = rango('x')
  const [yMinTray, yMax] = rango('y')
  const yMin = Math.min(0, yMinTray)
  const margen = 0.08 * Math.max(xMax - xMin, yMax - yMin) || 1
  const contenido = { xMin: xMin - margen, xMax: xMax + margen, yMin, yMax: yMax + margen }

  const enPlano: CuerpoEnPlano[] = completos.map((r) => {
    const { inicio } = r.planilla
    const vx = r.movimiento.velocidad('x', r.movimiento.t0)
    const vy = r.movimiento.velocidad('y', r.movimiento.t0)
    const angulo = (Math.atan2(vy, vx) * 180) / Math.PI
    const { destacados, extremos, ...ver } = vistaDe(r.id)
    const coordenada = (v: number) => formatoCorto.format(sinRuido(v) * f('length'))
    const coordenadas = (t: number) =>
      `(${coordenada(r.movimiento.posicion('x', t))}; ${coordenada(r.movimiento.posicion('y', t))}) ${unidades.length}`
    const puntoEn = (t: number): Punto => [r.movimiento.posicion('x', t), r.movimiento.posicion('y', t)]
    return {
      id: r.id,
      nombre: r.nombre,
      color: r.colores,
      movimiento: r.movimiento,
      instantes: instantesDe(r.movimiento),
      inicioArrastrable: inicio.x !== undefined && inicio.y !== undefined,
      v0xDato: inicio.vx !== undefined,
      v0yDato: inicio.vy !== undefined,
      etiquetaV0: `${formatoCorto.format(Math.hypot(vx, vy) * f('speed'))} ${unidades.speed} · ${formatoCorto.format(angulo)}°`,
      etiquetaV0x: `${formatoCorto.format(vx * f('speed'))} ${unidades.speed}`,
      etiquetaV0y: `${formatoCorto.format(vy * f('speed'))} ${unidades.speed}`,
      ver,
      destacados: puntosDelRecorrido(r.movimiento)
        .filter((p) => destacados.includes(p.clave))
        .map((p) => ({ punto: puntoEn(p.t), texto: coordenadas(p.t) })),
      extremos: extremos
        ? r.movimiento.extremosLocales('y').map(({ t, tipo }) => ({
            punto: puntoEn(t),
            texto: `${tipo === 'maximo' ? 'máx.' : 'mín.'} ${coordenadas(t)}`,
            tipo,
          }))
        : [],
      seleccionado: variosCuerpos && r.id === seleccionado.id,
      resaltado: seleccion?.id === r.id ? seleccion.tipo : null,
    }
  })

  const lecturas: Lectura[] = [
    { id: 't', nombre: 'Tiempo', math: `t = ${conUnidad(t, 'time', 3)}` },
    ...resueltos.flatMap((r): Lectura[] => {
      const m = r.movimiento
      const muestra = variosCuerpos ? r.colores.muestra : undefined
      if (!m) {
        return [
          {
            id: r.id,
            nombre: `Cuerpo ${r.nombre}`,
            muestra,
            separador: true,
            math: `\\text{${variosCuerpos ? `${r.nombre}: ` : ''}${r.estado}}`,
          },
        ]
      }
      return [
        {
          id: `${r.id}-posicion`,
          nombre: `Posición de ${r.nombre}`,
          muestra,
          separador: true,
          math: `x = ${conUnidad(m.posicion('x', t), 'length')},\\ y = ${conUnidad(m.posicion('y', t), 'length')}`,
        },
        {
          id: `${r.id}-velocidad`,
          nombre: `Velocidad de ${r.nombre}`,
          muestra,
          math: `v_x = ${conUnidad(m.velocidad('x', t), 'speed')},\\ v_y = ${conUnidad(m.velocidad('y', t), 'speed')}`,
        },
      ]
    }),
  ]

  // --- Side panel -----------------------------------------------------------------

  const gravedadElegida =
    gPersonalizada ? PERSONALIZADA : (GRAVEDADES.find((p) => p.g === g)?.id ?? PERSONALIZADA)
  const claseSelect =
    'mt-1 block w-full rounded-md border border-neutral-300 bg-white px-2 py-2 text-sm text-neutral-700 dark:border-neutral-600 dark:bg-neutral-900 dark:text-neutral-300'
  const enPanel = seleccion && resueltos.find((r) => r.id === seleccion.id)
  const bajoElPiso = enPanel?.movimiento && enPanel.movimiento.extremos('y')[0] < -1e-9
  const volver = () => setSeleccion(null)
  const panelGeneral = (
    <div className="space-y-5">
      <ListaCuerpos
        cuerpos={resueltos}
        seleccionadoId={seleccionado.id}
        puedeAgregar={cuerpos.length < MAXIMO_CUERPOS}
        onSeleccionar={(id) => abrirPanel('cuerpo', id)}
        onQuitar={quitarCuerpo}
        onAgregar={agregarCuerpo}
      />

      <label className="block">
        <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Ejemplos</span>
        <select value={ejemploId} onChange={(e) => cargarEjemplo(e.target.value)} className={claseSelect}>
          {EJEMPLOS_PLANO.map((e) => (
            <option key={e.id} value={e.id}>
              {e.nombre}
            </option>
          ))}
        </select>
      </label>

      <div>
        <label className="block">
          <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Gravedad</span>
          <select
            value={gravedadElegida}
            onChange={(e) => {
              const elegida = GRAVEDADES.find((p) => p.id === e.target.value)
              setGPersonalizada(!elegida)
              if (elegida) cambiarG(elegida.g, null)
            }}
            className={claseSelect}
          >
            {GRAVEDADES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre} · {new Intl.NumberFormat('es-AR').format(p.g)} m/s²
              </option>
            ))}
            <option value={PERSONALIZADA}>Personalizada…</option>
          </select>
        </label>
        {gravedadElegida === PERSONALIZADA && (
          <div className="mt-2 flex items-center gap-2 text-sm text-neutral-700 dark:text-neutral-300">
            <span className="shrink-0">g =</span>
            <NumberField value={g} onChange={(v) => cambiarG(v, 'gravedad')} ariaLabel="Gravedad personalizada en m/s²" />
            <span className="shrink-0">m/s²</span>
          </div>
        )}
        <span className="mt-1 block text-xs text-neutral-500 dark:text-neutral-400">
          Cada tramo nuevo empieza con una aceleración vertical de −g. Se puede cambiar en el panel de cada cuerpo (por
          ejemplo, para un cohete).
        </span>
      </div>

      <div>
        <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Unidades</span>
        <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-2">
          {(['length', 'time', 'speed', 'acceleration'] as const).map((clase) => (
            <label key={clase} className="flex flex-col gap-1 text-xs text-neutral-500 dark:text-neutral-400">
              {NOMBRE_CLASE[clase]}
              <UnitSelect
                kind={clase}
                value={unidades[clase]}
                onChange={(u) => setUnidades({ ...unidades, [clase]: u })}
                ariaLabel={`Unidad de ${NOMBRE_CLASE[clase].toLowerCase()}`}
              />
            </label>
          ))}
        </div>
        <span className="mt-1 block text-xs text-neutral-500 dark:text-neutral-400">
          Para los datos, las lecturas y los gráficos. Las reglas de la escena están en metros.
        </span>
      </div>

      <p className="text-xs text-neutral-500 dark:text-neutral-400">
        Las flechas están a la escala de las reglas. La de velocidad termina donde estaría el cuerpo 1 s después si siguiera
        con esa velocidad (1 m/s ↔ 1 m), y la de aceleración mide lo que cambia la velocidad en 1 s (1 m/s² ↔ 1 m).
      </p>

      <p className="rounded-md bg-sky-50 px-3 py-2 text-xs text-sky-800 dark:bg-sky-950/40 dark:text-sky-300">
        Tocá un cuerpo para editar sus tramos y elegir qué flechas mostrar, o tocá su recorrido para ver sus puntos más
        importantes.
      </p>
    </div>
  )

  const panel =
    enPanel && seleccion.tipo === 'cuerpo' ? (
      <PanelCuerpo
        key={enPanel.id}
        nombre={enPanel.nombre}
        colores={enPanel.colores}
        planilla={enPanel.planilla}
        resolucion={enPanel.resolucion}
        unidades={unidades}
        celdasConProblema={new Set(enPanel.resolucion.problemas.flatMap(celdasDeProblema))}
        avisos={
          bajoElPiso && (
            <p className="rounded-md border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm text-neutral-700 dark:border-neutral-700 dark:bg-neutral-900/50 dark:text-neutral-300">
              La trayectoria pasa por debajo del piso. Si el movimiento tiene que terminar al llegar al piso, fijá{' '}
              <i>y</i> = 0 al final del último tramo.
            </p>
          )
        }
        visibles={vistaDe(enPanel.id)}
        puedeQuitarse={variosCuerpos}
        onVisibles={(cambio) => cambiarVisibles(enPanel.id, cambio)}
        onCambiar={(celda, valor, clave) => cambiarCelda(enPanel.id, celda, valor, clave)}
        onAgregarTramo={() => agregarTramo(enPanel.id)}
        onQuitarTramo={(k) => quitarTramo(enPanel.id, k)}
        onRaiz={(k, i) => elegirRaiz(enPanel.id, k, i)}
        onQuitar={() => quitarCuerpo(enPanel.id)}
        onVolver={volver}
      />
    ) : enPanel && seleccion.tipo === 'recorrido' && enPanel.movimiento ? (
      <PanelRecorrido
        key={enPanel.id}
        nombre={enPanel.nombre}
        colores={enPanel.colores}
        movimiento={enPanel.movimiento}
        unidades={unidades}
        destacados={vistaDe(enPanel.id).destacados}
        conExtremos={vistaDe(enPanel.id).extremos}
        onDestacar={(clave, destacado) => destacar(enPanel.id, clave, destacado)}
        onExtremos={(extremos) => cambiarVisibles(enPanel.id, { extremos })}
        onIrA={reloj.irA}
        onVolver={volver}
      />
    ) : (
      panelGeneral
    )

  // --- Charts -------------------------------------------------------------------

  const ft = f('time')
  type Magnitud = 'posicion' | 'velocidad' | 'aceleracion'
  const CLASE: Record<Magnitud, ClaseUnidad> = { posicion: 'length', velocidad: 'speed', aceleracion: 'acceleration' }
  /** LaTeX symbol of a quantity along an axis, with the body's name when there are several. */
  function simbolo(magnitud: Magnitud, eje: Eje, nombre?: string): string {
    const cuerpo = nombre && variosCuerpos ? `\\text{${nombre}}` : ''
    if (magnitud === 'posicion') return cuerpo ? `${eje}_{${cuerpo}}` : eje
    const letra = magnitud === 'velocidad' ? 'v' : 'a'
    return `${letra}_{${eje}${cuerpo ? `,${cuerpo}` : ''}}`
  }
  function seriesDe(magnitud: Magnitud, eje: Eje): SerieGrafico[] {
    const fy = f(CLASE[magnitud])
    return completos.map((r) => ({
      color: r.colores.grafico,
      nombre: simbolo(magnitud, eje, r.nombre),
      piezas: r.movimiento.tramos
        .filter((tr) => tr.tf > tr.t0)
        .map((tr) => {
          const { x0, v0, a } = tr.ejes[eje]!
          const valor = (s: number) =>
            magnitud === 'posicion' ? x0 + v0 * s + 0.5 * a * s * s : magnitud === 'velocidad' ? v0 + a * s : a
          return { fn: (T: number) => valor(T / ft - tr.t0) * fy, domain: [tr.t0 * ft, tr.tf * ft] as [number, number] }
        }),
    }))
  }
  const guias = [...new Set(completos.flatMap((r) => r.movimiento.cambios))].map((c) => c * ft)
  const TITULOS: Record<Magnitud, string> = {
    posicion: 'Posición',
    velocidad: 'Velocidad',
    aceleracion: 'Aceleración',
  }

  // --- Selected body ----------------------------------------------------------------

  const notacion: Notacion = { nTramos: seleccionado.planilla.tramos.length, conEje: true }
  const nombreSeleccionado = variosCuerpos ? ` del cuerpo ${seleccionado.nombre}` : ''

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          Vista de costado, con el piso en y = 0 · arrastrá el punto hueco para cambiar la posición inicial y la punta de
          la flecha para cambiar la velocidad inicial · tocá un cuerpo para editar sus tramos, o su recorrido para ver
          sus puntos más importantes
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
            proporcionMinima={0.7}
            proporcionMaxima={0.6}
            anchoMaximo={1e6}
            ariaLabel={`Vista de costado con ${cuerpos.length === 1 ? 'un cuerpo' : `${cuerpos.length} cuerpos`} en movimiento`}
            panel={panel}
            superpuesto={<Lecturas lecturas={lecturas} />}
            ayuda="Ctrl+Z deshace y Ctrl+Y rehace · Esc vuelve al panel general"
            onFondo={volver}
          >
            <EscenaPlano
              cuerpos={enPlano}
              t={t}
              onMoverInicio={(id, p) => cambiarInicio(id, ['x', 'y'], p, 'arrastre-inicio')}
              onMoverVelocidad={(id, v) => cambiarInicio(id, ['vx', 'vy'], v, 'arrastre-velocidad')}
              onMoverComponente={cambiarComponente}
              onSeleccionar={(id) => abrirPanel('cuerpo', id)}
              onTocarRecorrido={(id) => abrirPanel('recorrido', id)}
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

      <div className={CAJA}>
        <h2 className={ROTULO}>Gráficos</h2>
        {completos.length === 0 ? (
          <p className="mt-3 text-sm text-neutral-600 dark:text-neutral-400">
            Completá los datos de algún cuerpo para ver sus gráficos.
          </p>
        ) : (
          <div className="mt-3 grid gap-x-8 gap-y-6 xl:grid-cols-2">
            {(['posicion', 'velocidad', 'aceleracion'] as const).flatMap((magnitud) =>
              EJES.map((eje) => (
                <div key={`${magnitud}-${eje}`} className="min-w-0">
                  <p className="mb-2 text-sm text-neutral-600 dark:text-neutral-400">
                    {TITULOS[magnitud]} {eje === 'x' ? 'horizontal' : 'vertical'} en función del tiempo
                  </p>
                  <FunctionChart
                    series={seriesDe(magnitud, eje)}
                    guias={guias}
                    instante={t * ft}
                    xUnit={u('time')}
                    ySymbol={simbolo(magnitud, eje)}
                    yUnit={u(CLASE[magnitud])}
                  />
                </div>
              )),
            )}
          </div>
        )}
      </div>

      <CajaCalculo nombre={nombreSeleccionado} resolucion={seleccionado.resolucion} notacion={notacion} />
    </div>
  )
}
