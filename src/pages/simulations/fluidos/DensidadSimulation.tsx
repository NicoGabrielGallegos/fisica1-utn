import { useState } from 'react'
import { BlockMath, InlineMath } from 'react-katex'
import EditorRango, { type RangoSlider } from '../../../components/controles/EditorRango'
import NumberField from '../../../components/controles/NumberField'
import Slider from '../../../components/controles/Slider'
import UnitSelect from '../../../components/controles/UnitSelect'
import type { Marco } from '../../../components/escena/contexto'
import CuerpoGeometrico from '../../../components/escena/CuerpoGeometrico'
import Escena, { Suelo } from '../../../components/escena/Escena'
import { extensionDe } from '../../../components/escena/proyeccion'
import { IconoCandado, IconoEngranaje } from '../../../components/iconos'
import {
  cambiarDensidad,
  cambiarDimension,
  cambiarForma,
  cambiarMasa,
  cambiarVolumen,
  densidadDe,
  fijaAlMover,
  LIMITES,
  magnitudQueSeAjusta,
  type Cuerpo,
  type Magnitud,
} from '../../../lib/fluidos/densidad'
import {
  SOLIDOS,
  solidoConVolumen,
  TIPOS_SOLIDO,
  volumenDe,
  type Solido,
  type TipoSolido,
} from '../../../lib/fluidos/solidos'
import { numeroLatex } from '../../../lib/formato'
import { fromSI, toSI, unitToLatex } from '../../../lib/units'
import LecturaMagnitudes, { TextoAjuste } from './LecturaMagnitudes'
import { MAGNITUDES, ORDEN_MAGNITUDES } from './magnitudesDensidad'

/** Default slider for every dimension: the whole allowed range, in 1 mm steps. */
const RANGO_DIMENSION: RangoSlider = { min: LIMITES.dimension[0], max: LIMITES.dimension[1], paso: 0.001 }

/**
 * Region the camera keeps framed: the drawing plus room on each side for the
 * dimension labels.
 */
function contenidoDe(solido: Solido): Marco {
  const { ancho, alto } = extensionDe(solido)
  const lateral = ancho * 0.65 + 0.15 * alto
  return { xMin: -lateral, xMax: lateral, yMin: 0, yMax: alto }
}

/** Denser bodies are drawn more opaque (log scale over the allowed range). */
function opacidadPorDensidad(rho: number): number {
  const [min, max] = LIMITES.densidad
  const t = Math.log(rho / min) / Math.log(max / min)
  return 0.12 + 0.8 * Math.min(1, Math.max(0, t))
}

const CAJA = 'rounded-lg border border-neutral-200 p-5 dark:border-neutral-700'
const ROTULO = 'text-xs font-semibold tracking-wide text-neutral-500 uppercase dark:text-neutral-400'

function TarjetaMagnitud({
  magnitud,
  valor,
  fija,
  onFijar,
  onCambiar,
}: {
  magnitud: Magnitud
  valor: number
  fija: Magnitud
  onFijar: () => void
  onCambiar: (valorSI: number) => void
}) {
  const def = MAGNITUDES[magnitud]
  const estaFija = magnitud === fija

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
          {def.nombre} (<InlineMath math={def.simbolo} />)
        </span>
        <button
          type="button"
          aria-pressed={estaFija}
          aria-label={`Fijar ${def.nombre.toLowerCase()}`}
          title={estaFija ? 'Fija' : `Fijar ${def.nombre.toLowerCase()}`}
          onClick={onFijar}
          className={`rounded p-1 transition ${
            estaFija
              ? 'text-sky-600 dark:text-sky-400'
              : 'text-neutral-400 hover:text-sky-600 dark:text-neutral-500 dark:hover:text-sky-400'
          }`}
        >
          <IconoCandado cerrado={estaFija} className="h-4 w-4" />
        </button>
      </div>
      <Slider value={valor} min={def.rango[0]} max={def.rango[1]} log onChange={onCambiar} ariaLabel={def.nombre} />
      <TextoAjuste magnitud={magnitud} fija={fija} />
    </div>
  )
}

function PasosFormula({ formula, reemplazo, resultado }: { formula: string; reemplazo: string; resultado: string }) {
  return (
    <div className="space-y-3">
      <div>
        <p className="text-xs text-neutral-500 dark:text-neutral-400">Fórmula</p>
        <div className="mt-1 text-neutral-700 dark:text-neutral-300">
          <BlockMath math={formula} />
        </div>
      </div>
      <div>
        <p className="text-xs text-neutral-500 dark:text-neutral-400">Reemplazando los valores</p>
        <div className="mt-1 overflow-x-auto text-neutral-700 dark:text-neutral-300">
          <BlockMath math={reemplazo} />
        </div>
      </div>
      <div className="text-xl font-semibold text-sky-700 dark:text-sky-300">
        <BlockMath math={resultado} />
      </div>
    </div>
  )
}

export default function DensidadSimulation() {
  const [cuerpo, setCuerpo] = useState<Cuerpo>(() => ({ solido: solidoConVolumen('cubo', 0.001), masa: 2.7 }))
  const [fija, setFija] = useState<Magnitud>('densidad')
  /** The quantity that changed last as a consequence of moving another one (shown in the derivation). */
  const [ajustada, setAjustada] = useState<Magnitud>('masa')
  const [unidades, setUnidades] = useState<Record<Magnitud | 'longitud', string>>({
    masa: 'kg',
    volumen: 'cm^3',
    densidad: 'kg/m^3',
    longitud: 'cm',
  })
  /** Custom slider range per dimension id (shared across shapes: 'r', 'h', 'a'…). */
  const [rangos, setRangos] = useState<Record<string, RangoSlider>>({})
  /** Dimension whose slider settings are open, if any. */
  const [configurando, setConfigurando] = useState<string | null>(null)
  const rangoDe = (id: string) => rangos[id] ?? RANGO_DIMENSION

  const volumen = volumenDe(cuerpo.solido)
  const densidad = densidadDe(cuerpo)
  const valores: Record<Magnitud, number> = { masa: cuerpo.masa, volumen, densidad }
  const defSolido = SOLIDOS[cuerpo.solido.tipo]
  const medida = (metros: number) =>
    `${numeroLatex(fromSI(metros, unidades.longitud, 'length'), 3)}\\,${unitToLatex(unidades.longitud)}`

  function mover(movida: Magnitud, siguiente: Cuerpo) {
    setCuerpo(siguiente)
    setAjustada(magnitudQueSeAjusta(movida, fija))
  }

  /** Any quantity can be changed, the locked one included (see fijaAlMover). */
  function cambiar(magnitud: Magnitud, valorSI: number) {
    const quieta = fijaAlMover(magnitud, fija)
    if (magnitud === 'masa') mover('masa', cambiarMasa(cuerpo, valorSI, quieta))
    else if (magnitud === 'volumen') mover('volumen', cambiarVolumen(cuerpo, valorSI, quieta))
    else mover('densidad', cambiarDensidad(cuerpo, valorSI, quieta))
  }

  /** Dimensions are locked along with the volume (the shape can still change). */
  function cambiarMedida(id: string, metros: number) {
    if (fija === 'volumen') return
    mover('volumen', cambiarDimension(cuerpo, id, metros, fijaAlMover('volumen', fija)))
  }

  const mostrada = ajustada === fija ? ORDEN_MAGNITUDES.find((m) => m !== fija)! : ajustada
  const conUnidad = (m: Magnitud) => `${numeroLatex(valores[m])}\\,${MAGNITUDES[m].unidadSI}`
  const resultadoEn = (m: Magnitud) =>
    `${MAGNITUDES[m].simbolo} = ${numeroLatex(fromSI(valores[m], unidades[m], MAGNITUDES[m].kind))}\\ ${unitToLatex(unidades[m])}`
  const relacion = {
    masa: { formula: 'm = \\rho \\cdot V', reemplazo: `m = ${conUnidad('densidad')} \\cdot ${conUnidad('volumen')}` },
    volumen: { formula: 'V = \\dfrac{m}{\\rho}', reemplazo: `V = \\dfrac{${conUnidad('masa')}}{${conUnidad('densidad')}}` },
    densidad: { formula: '\\rho = \\dfrac{m}{V}', reemplazo: `\\rho = \\dfrac{${conUnidad('masa')}}{${conUnidad('volumen')}}` },
  }[mostrada]

  const formulaVolumen = defSolido.formulaVolumen
  const volumenSimbolico = formulaVolumen.replace(/@(\w+)@/g, (_, id: string) => id)
  const volumenReemplazado = formulaVolumen.replace(
    /@(\w+)@/g,
    (_, id: string) => `\\left(${numeroLatex(cuerpo.solido.dims[id])}\\,\\text{m}\\right)`,
  )

  const panel = (
    <div className="space-y-4">
      <div>
        <label className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Forma</span>
          <select
            value={cuerpo.solido.tipo}
            onChange={(e) => setCuerpo(cambiarForma(cuerpo, e.target.value as TipoSolido))}
            className="min-w-0 flex-1 rounded-md border border-neutral-300 bg-white px-2 py-2 text-sm text-neutral-700 dark:border-neutral-600 dark:bg-neutral-900 dark:text-neutral-300"
          >
            {TIPOS_SOLIDO.map((tipo) => (
              <option key={tipo} value={tipo}>
                {SOLIDOS[tipo].nombre}
              </option>
            ))}
          </select>
        </label>
        <p className="mt-1.5 text-xs text-neutral-500 dark:text-neutral-400">
          Al cambiar la forma se mantienen la masa y el volumen.
        </p>
      </div>

      <div>
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Medidas</p>
          <UnitSelect
            kind="length"
            value={unidades.longitud}
            onChange={(u) => setUnidades({ ...unidades, longitud: u })}
            ariaLabel="Unidad de las medidas"
          />
        </div>
        <div className="mt-2 space-y-3">
          {defSolido.dimensiones.map((dim) => (
            <div key={dim.id}>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-expanded={configurando === dim.id}
                  aria-label={`Configurar el slider de ${dim.nombre.toLowerCase()}`}
                  title="Configurar mínimo, máximo y paso"
                  onClick={() => setConfigurando(configurando === dim.id ? null : dim.id)}
                  className={`rounded p-0.5 transition hover:text-sky-600 dark:hover:text-sky-400 ${
                    configurando === dim.id ? 'text-sky-600 dark:text-sky-400' : 'text-neutral-400 dark:text-neutral-500'
                  }`}
                >
                  <IconoEngranaje className="h-3.5 w-3.5" />
                </button>
                <span className="text-sm text-neutral-700 dark:text-neutral-300">
                  {dim.nombre} (<InlineMath math={dim.simbolo} />)
                </span>
              </div>
              {configurando === dim.id && (
                <EditorRango
                  rango={rangoDe(dim.id)}
                  limites={LIMITES.dimension}
                  kind="length"
                  unidad={unidades.longitud}
                  onCambiar={(rango) => setRangos({ ...rangos, [dim.id]: rango })}
                  onRestablecer={() => setRangos({ ...rangos, [dim.id]: RANGO_DIMENSION })}
                />
              )}
              <div className="mt-1 flex items-center gap-2">
                <Slider
                  value={cuerpo.solido.dims[dim.id]}
                  min={rangoDe(dim.id).min}
                  max={rangoDe(dim.id).max}
                  paso={rangoDe(dim.id).paso}
                  disabled={fija === 'volumen'}
                  onChange={(v) => cambiarMedida(dim.id, v)}
                  ariaLabel={dim.nombre}
                />
                <div className="w-24 shrink-0">
                  <NumberField
                    value={fromSI(cuerpo.solido.dims[dim.id], unidades.longitud, 'length')}
                    onChange={(v) => cambiarMedida(dim.id, toSI(v, unidades.longitud, 'length'))}
                    disabled={fija === 'volumen'}
                    ariaLabel={`${dim.nombre} en ${unidades.longitud}`}
                  />
                </div>
              </div>
            </div>
          ))}
          {fija === 'volumen' && (
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Con el volumen fijo no se pueden cambiar las medidas (sí la forma).
            </p>
          )}
        </div>
      </div>
    </div>
  )

  return (
    <div className="space-y-6">
      <div className={CAJA}>
        <h2 className={ROTULO}>Cuerpo</h2>
        <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
          {defSolido.nombre} · cuanto más denso, más opaco se dibuja · tocá una magnitud para escribir su valor
        </p>
        <div className="mt-3">
          <Escena
            contenido={contenidoDe(cuerpo.solido)}
            ariaLabel={`${defSolido.nombre} de densidad ${Math.round(densidad)} kg/m³`}
            panel={panel}
            superpuesto={
              <LecturaMagnitudes
                valores={valores}
                unidades={unidades}
                fija={fija}
                onUnidad={(m, u) => setUnidades({ ...unidades, [m]: u })}
                onCambiar={cambiar}
              />
            }
          >
            <Suelo />
            <CuerpoGeometrico solido={cuerpo.solido} opacidad={opacidadPorDensidad(densidad)} medida={medida} />
          </Escena>
        </div>
        <div className="mt-5 border-t border-neutral-200 pt-5 dark:border-neutral-700">
          <div className="grid gap-6 lg:grid-cols-3">
            {ORDEN_MAGNITUDES.map((magnitud) => (
              <TarjetaMagnitud
                key={magnitud}
                magnitud={magnitud}
                valor={valores[magnitud]}
                fija={fija}
                onFijar={() => setFija(magnitud)}
                onCambiar={(v) => cambiar(magnitud, v)}
              />
            ))}
          </div>
        </div>
      </div>

      <div className={CAJA}>
        <h2 className={ROTULO}>Cálculo</h2>
        <div className="mt-3 grid gap-6 md:grid-cols-2">
          <div>
            <p className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
              {MAGNITUDES[mostrada].nombre} (<InlineMath math={MAGNITUDES[mostrada].simbolo} />)
            </p>
            <PasosFormula formula={relacion.formula} reemplazo={relacion.reemplazo} resultado={resultadoEn(mostrada)} />
          </div>
          <div>
            <p className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
              Volumen {defSolido.articulo === 'la' ? 'de la' : 'del'} {defSolido.nombre.toLowerCase()} (
              <InlineMath math="V" />)
            </p>
            <PasosFormula
              formula={`V = ${volumenSimbolico}`}
              reemplazo={`V = ${volumenReemplazado}`}
              resultado={resultadoEn('volumen')}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
