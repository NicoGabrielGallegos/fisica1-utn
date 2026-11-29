import { BlockMath } from 'react-katex'

/**
 * The standard derivation block: the symbolic formula, the same formula with
 * the values substituted (SI, each with its unit) and the highlighted result.
 */
export default function PasosFormula({
  formula,
  reemplazo,
  resultado,
}: {
  formula: string
  reemplazo: string
  resultado: string
}) {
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
