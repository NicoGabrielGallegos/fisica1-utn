import type { ComponentType } from 'react'
import Movimiento1DSimulation from '../pages/simulations/cinematica/Movimiento1DSimulation'
import PlanoVerticalSimulation from '../pages/simulations/cinematica/PlanoVerticalSimulation'
import DensidadSimulation from '../pages/simulations/fluidos/DensidadSimulation'
import PresionSimulation from '../pages/simulations/fluidos/PresionSimulation'
import VasosComunicantesSimulation from '../pages/simulations/fluidos/VasosComunicantesSimulation'

export const simulationComponents: Record<string, ComponentType> = {
  'cinematica/movimiento-1d': Movimiento1DSimulation,
  'cinematica/plano-vertical': PlanoVerticalSimulation,
  'fluidos-y-periodico/densidad': DensidadSimulation,
  'fluidos-y-periodico/presion-hidrostatica': PresionSimulation,
  'fluidos-y-periodico/vasos-comunicantes': VasosComunicantesSimulation,
}

export function simulationComponentFor(sectionId: string, simulationId: string): ComponentType | undefined {
  return simulationComponents[`${sectionId}/${simulationId}`]
}
