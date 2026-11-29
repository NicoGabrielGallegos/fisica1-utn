import { useState } from 'react'
import { InlineMath } from 'react-katex'
import { numeroLatex } from '../../lib/formato'
import { fromSI, toSI, unitToLatex, type UnitKind } from '../../lib/units'
import NumberField from './NumberField'

/** A slider's range and step, in SI units. */
export interface RangoSlider {
  min: number
  max: number
  paso: number
}

/**
 * Inline editor for a slider's minimum, maximum and step, shown in the user's
 * unit. A change is only applied when the three values are consistent and
 * inside `limites`; otherwise the reason is shown in red and the slider keeps
 * its previous range.
 */
export default function EditorRango({
  rango,
  limites,
  kind,
  unidad,
  onCambiar,
  onRestablecer,
  permitirNegativos = false,
}: {
  rango: RangoSlider
  limites: readonly [number, number]
  kind: UnitKind
  unidad: string
  onCambiar: (rango: RangoSlider) => void
  onRestablecer: () => void
  permitirNegativos?: boolean
}) {
  const [error, setError] = useState<string | null>(null)
  const unidadTex = unitToLatex(unidad)
  const enUnidad = (valorSI: number) => `${numeroLatex(fromSI(valorSI, unidad, kind))}\\,${unidadTex}`

  function intentar(campo: keyof RangoSlider, valor: number) {
    const candidato = { ...rango, [campo]: toSI(valor, unidad, kind) }
    const tolerancia = 1e-9
    if (candidato.min < limites[0] * (1 - tolerancia) || candidato.max > limites[1] * (1 + tolerancia)) {
      setError('fuera')
    } else if (candidato.min >= candidato.max) {
      setError('El mínimo tiene que ser menor que el máximo.')
    } else if (candidato.paso > candidato.max - candidato.min) {
      setError('El paso no puede ser mayor que el rango del slider.')
    } else {
      setError(null)
      onCambiar(candidato)
    }
  }

  const campos: { id: keyof RangoSlider; nombre: string }[] = [
    { id: 'min', nombre: 'Mínimo' },
    { id: 'max', nombre: 'Máximo' },
    { id: 'paso', nombre: 'Paso' },
  ]

  return (
    <div className="mt-2 rounded-md border border-neutral-200 p-3 dark:border-neutral-700">
      <div className="grid grid-cols-3 gap-2">
        {campos.map(({ id, nombre }) => (
          <label key={id} className="text-xs text-neutral-500 dark:text-neutral-400">
            {nombre}
            <div className="mt-1">
              <NumberField
                value={fromSI(rango[id], unidad, kind)}
                onChange={(v) => intentar(id, v)}
                ariaLabel={`${nombre} del slider en ${unidad}`}
                permitirNegativos={permitirNegativos && id !== 'paso'}
              />
            </div>
          </label>
        ))}
      </div>
      {error && (
        <p className="mt-2 text-xs text-red-600 dark:text-red-400">
          {error === 'fuera' ? (
            <>
              El rango tiene que estar entre <InlineMath math={enUnidad(limites[0])} /> y{' '}
              <InlineMath math={enUnidad(limites[1])} />.
            </>
          ) : (
            error
          )}
        </p>
      )}
      <div className="mt-2 flex items-center justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-400">
        <span>
          Valores en <InlineMath math={unidadTex} />
        </span>
        <button
          type="button"
          onClick={() => {
            setError(null)
            onRestablecer()
          }}
          className="text-sky-600 hover:underline dark:text-sky-400"
        >
          Restablecer
        </button>
      </div>
    </div>
  )
}
