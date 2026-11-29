import type { ComponentType } from 'react'
import DensidadSimulation from '../pages/simulations/fluidos/DensidadSimulation'
import PresionSimulation from '../pages/simulations/fluidos/PresionSimulation'

export const simulationComponents: Record<string, ComponentType> = {
  'fluidos-y-periodico/densidad': DensidadSimulation,
  'fluidos-y-periodico/presion-hidrostatica': PresionSimulation,
}

export function simulationComponentFor(sectionId: string, simulationId: string): ComponentType | undefined {
  return simulationComponents[`${sectionId}/${simulationId}`]
}
