import { Link } from 'react-router-dom'
import type { Calculator } from '../data/calculators'
import type { Formula } from '../data/formulas'
import type { Simulation } from '../data/simulations'

interface CalculatorDrawerProps {
  sectionId: string
  activeCalculatorId?: string
  activeSimulationId?: string
  simulations: Simulation[]
  calculators: Calculator[]
  /** Omit to hide the "Fórmulas usadas" section entirely (e.g. on formula pages). */
  formulas?: Formula[]
}

const TITULO = 'text-xs font-semibold tracking-wide text-neutral-500 uppercase dark:text-neutral-400'

function DrawerLink({ to, active, label }: { to: string; active: boolean; label: string }) {
  return (
    <Link
      to={to}
      className={`block rounded-md px-3 py-1.5 text-sm transition ${
        active
          ? 'bg-sky-100 font-medium text-sky-700 dark:bg-sky-950 dark:text-sky-300'
          : 'text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800'
      }`}
    >
      {label}
    </Link>
  )
}

/** Side navigation for a unit's pages. Empty groups (e.g. no calculators in a unit) are hidden. */
export default function CalculatorDrawer({
  sectionId,
  activeCalculatorId,
  activeSimulationId,
  simulations,
  calculators,
  formulas,
}: CalculatorDrawerProps) {
  return (
    <aside className="shrink-0 md:w-56">
      <div className="space-y-6 md:sticky md:top-6">
        {simulations.length > 0 && (
          <div>
            <h2 className={TITULO}>Simulaciones</h2>
            <nav className="mt-2 space-y-0.5">
              {simulations.map((simulation) => (
                <DrawerLink
                  key={simulation.id}
                  to={`/${sectionId}/simulacion/${simulation.id}`}
                  active={simulation.id === activeSimulationId}
                  label={simulation.title}
                />
              ))}
            </nav>
          </div>
        )}

        {calculators.length > 0 && (
          <div>
            <h2 className={TITULO}>Calculadoras</h2>
            <nav className="mt-2 space-y-0.5">
              {calculators.map((calculator) => (
                <DrawerLink
                  key={calculator.id}
                  to={`/${sectionId}/calculadora/${calculator.id}`}
                  active={calculator.id === activeCalculatorId}
                  label={calculator.title}
                />
              ))}
            </nav>
          </div>
        )}

        {formulas && (
          <div>
            <h2 className={TITULO}>Fórmulas usadas</h2>
            <nav className="mt-2 space-y-0.5">
              {formulas.length === 0 && (
                <p className="px-3 text-sm text-neutral-400 dark:text-neutral-500">
                  Sin fórmulas asociadas todavía.
                </p>
              )}
              {formulas.map((formula) => (
                <DrawerLink
                  key={formula.id}
                  to={`/${sectionId}/formula/${formula.id}`}
                  active={false}
                  label={formula.name}
                />
              ))}
            </nav>
          </div>
        )}
      </div>
    </aside>
  )
}
