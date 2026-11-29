import { InlineMath } from 'react-katex'
import EditorValor from '../../../components/controles/EditorValor'
import Lecturas from '../../../components/escena/Lecturas'
import { magnitudQueSeAjusta, type Magnitud } from '../../../lib/fluidos/densidad'
import { MATERIALES_SOLIDOS } from '../../../lib/fluidos/entorno'
import { numeroLatex } from '../../../lib/formato'
import { fromSI, unitToLatex } from '../../../lib/units'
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

const PRESETS_MATERIALES = MATERIALES_SOLIDOS.map((m) => ({
  id: m.id,
  etiqueta: `${m.nombre} (${m.rho} kg/m³)`,
  valor: m.rho,
}))

/** m, V and ρ over the scene; each opens a menu to type its value and unit. */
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
  return (
    <Lecturas
      lecturas={ORDEN_MAGNITUDES.map((m) => {
        const def = MAGNITUDES[m]
        const enUnidad = fromSI(valores[m], unidades[m], def.kind)
        return {
          id: m,
          math: `${def.simbolo} = ${numeroLatex(enUnidad)}\\ ${unitToLatex(unidades[m])}`,
          nombre: def.nombre,
          fija: fija === m,
          editor: (
            <EditorValor
              nombre={def.nombre}
              simbolo={def.simbolo}
              valor={valores[m]}
              kind={def.kind}
              unidad={unidades[m]}
              onUnidad={(u) => onUnidad(m, u)}
              onCambiar={(v) => onCambiar(m, v)}
              presets={m === 'densidad' ? PRESETS_MATERIALES : undefined}
              etiquetaPresets="Material"
              pie={<TextoAjuste magnitud={m} fija={fija} />}
            />
          ),
        }
      })}
    />
  )
}
