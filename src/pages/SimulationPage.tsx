import type { ComponentType } from 'react'
import { Link, useParams } from 'react-router-dom'
import Breadcrumb from '../components/Breadcrumb'
import CalculatorDrawer from '../components/CalculatorDrawer'
import PageContainer from '../components/PageContainer'
import { calculatorsForSection } from '../data/calculators'
import { formulas } from '../data/formulas'
import { sections } from '../data/sections'
import { simulationComponentFor } from '../data/simulationComponents'
import { simulations, simulationsForSection } from '../data/simulations'

function SimulationBody({ component: Component }: { component?: ComponentType }) {
  if (!Component) {
    return (
      <div className="rounded-lg border border-dashed border-neutral-300 p-8 text-center text-neutral-500 dark:border-neutral-700 dark:text-neutral-400">
        Esta simulación todavía está en construcción.
      </div>
    )
  }
  return <Component />
}

export default function SimulationPage() {
  const { sectionId, simulationId } = useParams<{ sectionId: string; simulationId: string }>()
  const section = sections.find((s) => s.id === sectionId)
  const simulation = simulations.find((s) => s.id === simulationId && s.sectionId === sectionId)

  if (!section || !simulation) {
    return (
      <PageContainer>
        <p className="text-neutral-600 dark:text-neutral-400">Simulación no encontrada.</p>
        <Link to="/" className="text-sky-600 dark:text-sky-400">
          Volver al inicio
        </Link>
      </PageContainer>
    )
  }

  const simulationFormulas = formulas.filter((formula) => simulation.formulaIds.includes(formula.id))

  return (
    <div className="px-6 py-10">
      <Breadcrumb
        items={[
          { label: 'Unidades', to: '/' },
          { label: section.title, to: `/${section.id}` },
          { label: simulation.title },
        ]}
      />

      {/* Same layout as CalculatorPage: drawer hugging the left edge, content
          centered in the remaining space. */}
      <div className="mt-6 flex flex-col gap-8 md:flex-row md:items-start">
        <CalculatorDrawer
          sectionId={section.id}
          activeSimulationId={simulation.id}
          simulations={simulationsForSection(section.id)}
          calculators={calculatorsForSection(section.id)}
          formulas={simulationFormulas}
        />

        <div className="flex min-w-0 flex-1 justify-center">
          <div className="w-full max-w-4xl">
            <h1 className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">{simulation.title}</h1>
            <p className="mt-2 text-neutral-600 dark:text-neutral-400">{simulation.description}</p>

            <div className="mt-8">
              <SimulationBody component={simulationComponentFor(section.id, simulation.id)} />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
