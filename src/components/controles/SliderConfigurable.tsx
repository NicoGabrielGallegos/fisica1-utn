import { useState, type ReactNode } from 'react'
import { fromSI, toSI, type UnitKind } from '../../lib/units'
import { IconoEngranaje } from '../iconos'
import EditorRango, { type RangoSlider } from './EditorRango'
import NumberField from './NumberField'
import Slider from './Slider'

/**
 * Labelled linear slider with a small gray gear left of the label that opens
 * an inline editor for its minimum, maximum and step. By default it also shows
 * a numeric field in the user's unit.
 */
export default function SliderConfigurable({
  etiqueta,
  nombre,
  valor,
  rango,
  rangoPorDefecto,
  limites,
  kind,
  unidad,
  onRango,
  onCambiar,
  disabled = false,
  conCampo = true,
  permitirNegativos = false,
}: {
  /** Label contents (may include KaTeX). */
  etiqueta: ReactNode
  /** Plain-text name for accessibility. */
  nombre: string
  /** SI value. */
  valor: number
  rango: RangoSlider
  rangoPorDefecto: RangoSlider
  limites: readonly [number, number]
  kind: UnitKind
  unidad: string
  onRango: (rango: RangoSlider) => void
  onCambiar: (valorSI: number) => void
  disabled?: boolean
  conCampo?: boolean
  /** For values that can be zero or negative (positions). */
  permitirNegativos?: boolean
}) {
  const [configurando, setConfigurando] = useState(false)

  return (
    <div>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          aria-expanded={configurando}
          aria-label={`Configurar el slider de ${nombre.toLowerCase()}`}
          title="Configurar mínimo, máximo y paso"
          onClick={() => setConfigurando(!configurando)}
          className={`rounded p-0.5 transition hover:text-sky-600 dark:hover:text-sky-400 ${
            configurando ? 'text-sky-600 dark:text-sky-400' : 'text-neutral-400 dark:text-neutral-500'
          }`}
        >
          <IconoEngranaje className="h-3.5 w-3.5" />
        </button>
        <span className="text-sm text-neutral-700 dark:text-neutral-300">{etiqueta}</span>
      </div>
      {configurando && (
        <EditorRango
          rango={rango}
          limites={limites}
          kind={kind}
          unidad={unidad}
          onCambiar={onRango}
          onRestablecer={() => onRango(rangoPorDefecto)}
          permitirNegativos={permitirNegativos}
        />
      )}
      <div className="mt-1 flex items-center gap-2">
        <Slider
          value={valor}
          min={rango.min}
          max={rango.max}
          paso={rango.paso}
          disabled={disabled}
          onChange={onCambiar}
          ariaLabel={nombre}
        />
        {conCampo && (
          <div className="w-24 shrink-0">
            <NumberField
              value={fromSI(valor, unidad, kind)}
              onChange={(v) => onCambiar(toSI(v, unidad, kind))}
              disabled={disabled}
              ariaLabel={`${nombre} en ${unidad}`}
              permitirNegativos={permitirNegativos}
            />
          </div>
        )}
      </div>
    </div>
  )
}
