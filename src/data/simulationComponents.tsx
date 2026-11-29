import type { ComponentType } from 'react'
import DensidadSimulation from '../pages/simulations/fluidos/DensidadSimulation'

export const simulationComponents: Record<string, ComponentType> = {
  'fluidos-y-periodico/densidad': DensidadSimulation,
}

export function simulationComponentFor(sectionId: string, simulationId: string): ComponentType | undefined {
  return simulationComponents[`${sectionId}/${simulationId}`]
}
