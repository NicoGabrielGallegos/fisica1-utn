import type { ComponentType } from 'react'
import { Link, useParams } from 'react-router-dom'
import PageContainer from '../components/PageContainer'
import PaginaUnidad from '../components/PaginaUnidad'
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

  // Simulations use the whole width: the scene and the charts are the point of the page.
  return (
    <PaginaUnidad
      ancho="completo"
      migas={[
        { label: 'Unidades', to: '/' },
        { label: section.title, to: `/${section.id}` },
        { label: simulation.title },
      ]}
      menu={{
        sectionId: section.id,
        activeSimulationId: simulation.id,
        simulations: simulationsForSection(section.id),
        calculators: calculatorsForSection(section.id),
        formulas: simulationFormulas,
      }}
    >
      <h1 className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">{simulation.title}</h1>
      <p className="mt-2 max-w-4xl text-neutral-600 dark:text-neutral-400">{simulation.description}</p>

      <div className="mt-6">
        <SimulationBody component={simulationComponentFor(section.id, simulation.id)} />
      </div>
    </PaginaUnidad>
  )
}
