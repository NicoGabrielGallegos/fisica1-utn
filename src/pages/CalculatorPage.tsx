import type { ComponentType } from 'react'
import { Link, useParams } from 'react-router-dom'
import PageContainer from '../components/PageContainer'
import PaginaUnidad from '../components/PaginaUnidad'
import { calculatorComponentFor } from '../data/calculatorComponents'
import { calculators, calculatorsForSection } from '../data/calculators'
import { formulas } from '../data/formulas'
import { sections } from '../data/sections'
import { simulationsForSection } from '../data/simulations'

function CalculatorBody({ component: Component }: { component?: ComponentType }) {
  if (!Component) {
    return (
      <div className="rounded-lg border border-dashed border-neutral-300 p-8 text-center text-neutral-500 dark:border-neutral-700 dark:text-neutral-400">
        Esta calculadora todavía está en construcción.
      </div>
    )
  }
  return <Component />
}

export default function CalculatorPage() {
  const { sectionId, calculatorId } = useParams<{ sectionId: string; calculatorId: string }>()
  const section = sections.find((s) => s.id === sectionId)
  const calculator = calculators.find((c) => c.id === calculatorId && c.sectionId === sectionId)

  if (!section || !calculator) {
    return (
      <PageContainer>
        <p className="text-neutral-600 dark:text-neutral-400">Calculadora no encontrada.</p>
        <Link to="/" className="text-sky-600 dark:text-sky-400">
          Volver al inicio
        </Link>
      </PageContainer>
    )
  }

  const calculatorFormulas = formulas.filter((formula) => calculator.formulaIds.includes(formula.id))

  return (
    <PaginaUnidad
      ancho="completo"
      migas={[
        { label: 'Unidades', to: '/' },
        { label: section.title, to: `/${section.id}` },
        { label: calculator.title },
      ]}
      menu={{
        sectionId: section.id,
        activeCalculatorId: calculator.id,
        simulations: simulationsForSection(section.id),
        calculators: calculatorsForSection(section.id),
        formulas: calculatorFormulas,
      }}
    >
      <h1 className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">{calculator.title}</h1>
      <p className="mt-2 max-w-4xl text-neutral-600 dark:text-neutral-400">{calculator.description}</p>

      <div className="mt-8">
        <CalculatorBody component={calculatorComponentFor(section.id, calculator.id)} />
      </div>
    </PaginaUnidad>
  )
}
