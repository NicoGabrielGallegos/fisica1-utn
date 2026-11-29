import type { ReactNode } from 'react'
import { InlineMath } from 'react-katex'
import { fromSI, toSI, type UnitKind } from '../../lib/units'
import NumberField from './NumberField'
import UnitSelect from './UnitSelect'

export interface OpcionPreset {
  id: string
  /** Plain text: it goes inside a native <option>. */
  etiqueta: string
  /** SI value. */
  valor: number
}

/**
 * Body of a readout's floating menu: title, value + unit, an optional preset
 * <select> (materials, planets…) and an optional footnote. No sliders.
 */
export default function EditorValor({
  nombre,
  simbolo,
  valor,
  kind,
  unidad,
  onUnidad,
  onCambiar,
  presets,
  etiquetaPresets,
  pie,
}: {
  nombre: string
  /** LaTeX symbol shown next to the name. */
  simbolo: string
  /** SI value. */
  valor: number
  kind: UnitKind
  unidad: string
  onUnidad: (unidad: string) => void
  onCambiar: (valorSI: number) => void
  presets?: OpcionPreset[]
  etiquetaPresets?: string
  pie?: ReactNode
}) {
  const presetActual = presets?.find((p) => Math.abs(valor - p.valor) <= 0.005 * Math.abs(p.valor))

  return (
    <div className="space-y-2.5">
      <p className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
        {nombre} (<InlineMath math={simbolo} />)
      </p>
      <div className="flex items-center gap-2">
        <NumberField
          autoFocus
          value={fromSI(valor, unidad, kind)}
          onChange={(v) => onCambiar(toSI(v, unidad, kind))}
          ariaLabel={`${nombre} en ${unidad}`}
        />
        <UnitSelect kind={kind} value={unidad} onChange={onUnidad} ariaLabel={`Unidad de ${nombre.toLowerCase()}`} />
      </div>
      {presets && (
        <label className="block text-xs text-neutral-500 dark:text-neutral-400">
          {etiquetaPresets}
          <select
            value={presetActual?.id ?? ''}
            onChange={(e) => {
              const preset = presets.find((p) => p.id === e.target.value)
              if (preset) onCambiar(preset.valor)
            }}
            className="mt-1 block w-full rounded-md border border-neutral-300 bg-white px-2 py-2 text-sm text-neutral-700 dark:border-neutral-600 dark:bg-neutral-900 dark:text-neutral-300"
          >
            <option value="" disabled>
              Otro (valor propio)
            </option>
            {presets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.etiqueta}
              </option>
            ))}
          </select>
        </label>
      )}
      {pie}
    </div>
  )
}
