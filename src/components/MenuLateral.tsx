import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Calculator } from '../data/calculators'
import type { Formula } from '../data/formulas'
import type { Simulation } from '../data/simulations'
import { IconoChevron } from './iconos'

export interface ContenidoMenu {
  sectionId: string
  activeCalculatorId?: string
  activeSimulationId?: string
  simulations: Simulation[]
  calculators: Calculator[]
  /** Omit to hide the "Fórmulas usadas" group entirely (e.g. on formula pages). */
  formulas?: Formula[]
}

function Enlace({
  to,
  activo,
  etiqueta,
  onNavegar,
}: {
  to: string
  activo: boolean
  etiqueta: string
  onNavegar?: () => void
}) {
  return (
    <Link
      to={to}
      onClick={onNavegar}
      aria-current={activo ? 'page' : undefined}
      className={`block rounded-md px-3 py-1.5 text-sm transition ${
        activo
          ? 'bg-sky-100 font-medium text-sky-700 dark:bg-sky-950 dark:text-sky-300'
          : 'text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800'
      }`}
    >
      {etiqueta}
    </Link>
  )
}

/** A group of links whose title folds and unfolds it. */
function Grupo({ titulo, children }: { titulo: string; children: ReactNode }) {
  const [abierto, setAbierto] = useState(true)
  return (
    <div>
      <button
        type="button"
        onClick={() => setAbierto(!abierto)}
        aria-expanded={abierto}
        className="flex w-full items-center justify-between rounded-md px-3 py-1 text-xs font-semibold tracking-wide text-neutral-500 uppercase transition hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-200"
      >
        {titulo}
        <IconoChevron className={`h-3.5 w-3.5 transition-transform ${abierto ? '' : '-rotate-90'}`} />
      </button>
      {abierto && <nav className="mt-1 space-y-0.5">{children}</nav>}
    </div>
  )
}

/**
 * The links of a unit's pages (simulations, calculators, formulas), in
 * foldable groups. Empty groups are hidden. `onNavegar` lets the mobile
 * drawer close itself when a link is followed.
 */
export default function MenuLateral({ contenido, onNavegar }: { contenido: ContenidoMenu; onNavegar?: () => void }) {
  const { sectionId, activeCalculatorId, activeSimulationId, simulations, calculators, formulas } = contenido
  return (
    <div className="space-y-5">
      {simulations.length > 0 && (
        <Grupo titulo="Simulaciones">
          {simulations.map((simulation) => (
            <Enlace
              key={simulation.id}
              to={`/${sectionId}/simulacion/${simulation.id}`}
              activo={simulation.id === activeSimulationId}
              etiqueta={simulation.title}
              onNavegar={onNavegar}
            />
          ))}
        </Grupo>
      )}

      {calculators.length > 0 && (
        <Grupo titulo="Calculadoras">
          {calculators.map((calculator) => (
            <Enlace
              key={calculator.id}
              to={`/${sectionId}/calculadora/${calculator.id}`}
              activo={calculator.id === activeCalculatorId}
              etiqueta={calculator.title}
              onNavegar={onNavegar}
            />
          ))}
        </Grupo>
      )}

      {formulas && (
        <Grupo titulo="Fórmulas usadas">
          {formulas.length === 0 && (
            <p className="px-3 text-sm text-neutral-400 dark:text-neutral-500">Sin fórmulas asociadas todavía.</p>
          )}
          {formulas.map((formula) => (
            <Enlace
              key={formula.id}
              to={`/${sectionId}/formula/${formula.id}`}
              activo={false}
              etiqueta={formula.name}
              onNavegar={onNavegar}
            />
          ))}
        </Grupo>
      )}
    </div>
  )
}
