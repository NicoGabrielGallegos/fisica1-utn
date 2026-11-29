import { useEffect, useRef, useState } from 'react'
import { InlineMath } from 'react-katex'
import NumberField from '../../../components/controles/NumberField'
import UnitSelect from '../../../components/controles/UnitSelect'
import { IconoCandado } from '../../../components/iconos'
import { magnitudQueSeAjusta, type Magnitud } from '../../../lib/fluidos/densidad'
import { MATERIALES_SOLIDOS } from '../../../lib/fluidos/entorno'
import { numeroLatex } from '../../../lib/formato'
import { fromSI, toSI, unitToLatex } from '../../../lib/units'
import { MAGNITUDES, ORDEN_MAGNITUDES } from './magnitudesDensidad'

/** One-line explanation of what moving `magnitud` does, given the locked one. */
export function TextoAjuste({ magnitud, fija }: { magnitud: Magnitud; fija: Magnitud }) {
  const seAjusta = MAGNITUDES[magnitudQueSeAjusta(magnitud, fija)]
  const nombre = (
    <>
      {seAjusta.articulo} {seAjusta.nombre.toLowerCase()} (<InlineMath math={seAjusta.simbolo} />)
    </>
  )
  return (
    <p className="text-xs text-neutral-500 dark:text-neutral-400">
      {magnitud === fija ? (
        <>Fija: no cambia al mover las otras. Si la cambiás vos, se ajusta {nombre}.</>
      ) : (
        <>Al cambiarla se ajusta {nombre}.</>
      )}
    </p>
  )
}

/**
 * Readout of m, V and ρ over the scene's top-left corner. Clicking one opens a
 * floating menu to type its value and pick its unit (and, for density, a
 * material). Closes on outside click or Escape.
 */
export default function LecturaMagnitudes({
  valores,
  unidades,
  fija,
  onUnidad,
  onCambiar,
}: {
  valores: Record<Magnitud, number>
  unidades: Record<Magnitud, string>
  fija: Magnitud
  onUnidad: (magnitud: Magnitud, unidad: string) => void
  onCambiar: (magnitud: Magnitud, valorSI: number) => void
}) {
  const [abierta, setAbierta] = useState<Magnitud | null>(null)
  const raizRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!abierta) return
    const alTocarFuera = (e: PointerEvent) => {
      if (!raizRef.current?.contains(e.target as Node)) setAbierta(null)
    }
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAbierta(null)
    }
    document.addEventListener('pointerdown', alTocarFuera)
    document.addEventListener('keydown', alTeclear)
    return () => {
      document.removeEventListener('pointerdown', alTocarFuera)
      document.removeEventListener('keydown', alTeclear)
    }
  }, [abierta])

  const enUnidad = (m: Magnitud) => fromSI(valores[m], unidades[m], MAGNITUDES[m].kind)

  return (
    <div ref={raizRef} className="relative">
      <div className="flex flex-col items-stretch rounded-md border border-neutral-200 bg-white/90 p-1 text-sm shadow-sm backdrop-blur-sm dark:border-neutral-700 dark:bg-neutral-900/90">
        {ORDEN_MAGNITUDES.map((m) => (
          <button
            key={m}
            type="button"
            aria-haspopup="dialog"
            aria-expanded={abierta === m}
            title={`Editar ${MAGNITUDES[m].nombre.toLowerCase()}`}
            onClick={() => setAbierta(abierta === m ? null : m)}
            className={`flex items-center justify-between gap-2 rounded px-2 py-0.5 text-left text-neutral-800 transition hover:bg-sky-50 dark:text-neutral-200 dark:hover:bg-sky-950/60 ${
              abierta === m ? 'bg-sky-50 dark:bg-sky-950/60' : ''
            }`}
          >
            <InlineMath math={`${MAGNITUDES[m].simbolo} = ${numeroLatex(enUnidad(m))}\\ ${unitToLatex(unidades[m])}`} />
            {fija === m && (
              <span className="text-sky-600 dark:text-sky-400" title="Fija">
                <IconoCandado cerrado className="h-3 w-3" />
              </span>
            )}
          </button>
        ))}
      </div>

      {abierta && (
        <div
          role="dialog"
          aria-label={MAGNITUDES[abierta].nombre}
          className="absolute top-full left-0 mt-1 w-64 space-y-2.5 rounded-md border border-neutral-200 bg-white p-3 shadow-lg dark:border-neutral-700 dark:bg-neutral-900"
        >
          <p className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
            {MAGNITUDES[abierta].nombre} (<InlineMath math={MAGNITUDES[abierta].simbolo} />)
          </p>
          <div className="flex items-center gap-2">
            <NumberField
              key={abierta}
              autoFocus
              value={enUnidad(abierta)}
              onChange={(v) => onCambiar(abierta, toSI(v, unidades[abierta], MAGNITUDES[abierta].kind))}
              ariaLabel={`${MAGNITUDES[abierta].nombre} en ${unidades[abierta]}`}
            />
            <UnitSelect
              kind={MAGNITUDES[abierta].kind}
              value={unidades[abierta]}
              onChange={(u) => onUnidad(abierta, u)}
              ariaLabel={`Unidad de ${MAGNITUDES[abierta].nombre.toLowerCase()}`}
            />
          </div>
          {abierta === 'densidad' && (
            <label className="block text-xs text-neutral-500 dark:text-neutral-400">
              Material
              <select
                value={MATERIALES_SOLIDOS.find((mat) => Math.abs(valores.densidad - mat.rho) <= 0.005 * mat.rho)?.id ?? ''}
                onChange={(e) => {
                  const material = MATERIALES_SOLIDOS.find((mat) => mat.id === e.target.value)
                  if (material) onCambiar('densidad', material.rho)
                }}
                className="mt-1 block w-full rounded-md border border-neutral-300 bg-white px-2 py-2 text-sm text-neutral-700 dark:border-neutral-600 dark:bg-neutral-900 dark:text-neutral-300"
              >
                <option value="" disabled>
                  Otro (valor propio)
                </option>
                {MATERIALES_SOLIDOS.map((mat) => (
                  <option key={mat.id} value={mat.id}>
                    {mat.nombre} ({mat.rho} kg/m³)
                  </option>
                ))}
              </select>
            </label>
          )}
          <TextoAjuste magnitud={abierta} fija={fija} />
        </div>
      )}
    </div>
  )
}
