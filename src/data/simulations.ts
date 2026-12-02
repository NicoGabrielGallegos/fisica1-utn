export interface Simulation {
  id: string
  sectionId: string
  title: string
  description: string
  available: boolean
  /** ids of formulas (from data/formulas.ts) the simulation illustrates */
  formulaIds: string[]
}

export const simulations: Simulation[] = [
  {
    id: 'movimiento-1d',
    sectionId: 'cinematica',
    title: 'Movimiento en una dimensión',
    description:
      'Cuerpos sobre una pista, cada uno con tramos de MRU y MRUV: fijá algunos datos y el simulador calcula el resto, con los gráficos de posición, velocidad y aceleración.',
    available: true,
    formulaIds: ['mru-posicion', 'mruv-velocidad', 'mruv-posicion', 'ecuacion-complementaria'],
  },
  {
    id: 'plano-vertical',
    sectionId: 'cinematica',
    title: 'Tiro vertical y oblicuo',
    description: 'Vista lateral con gravedad: caída libre, tiro vertical y tiro oblicuo, por tramos.',
    available: false,
    formulaIds: ['tiro-oblicuo-x', 'tiro-oblicuo-y'],
  },
  {
    id: 'plano-xy',
    sectionId: 'cinematica',
    title: 'Movimiento en el plano',
    description: 'Vista desde arriba: cuerpos que se mueven en x e y con aceleración en cualquier dirección.',
    available: false,
    formulaIds: ['mruv-velocidad', 'mruv-posicion'],
  },
  {
    id: 'densidad',
    sectionId: 'fluidos-y-periodico',
    title: 'Densidad',
    description: 'Un cuerpo geométrico con masa, volumen y densidad: fijá una y mirá cómo se relacionan las otras dos.',
    available: true,
    formulaIds: ['densidad'],
  },
  {
    id: 'presion-hidrostatica',
    sectionId: 'fluidos-y-periodico',
    title: 'Presión hidrostática',
    description: 'Un estanque de forma libre: mové un punto dentro del líquido y mirá la presión manométrica y absoluta.',
    available: true,
    formulaIds: ['presion', 'presion-hidrostatica'],
  },
  {
    id: 'vasos-comunicantes',
    sectionId: 'fluidos-y-periodico',
    title: 'Vasos comunicantes',
    description: 'Tubos de distintas formas conectados por la base: con un líquido sube a la misma altura en todos; con otro líquido en un tubo, los niveles se desacomodan.',
    available: true,
    formulaIds: ['presion-hidrostatica'],
  },
  {
    id: 'principio-de-pascal',
    sectionId: 'fluidos-y-periodico',
    title: 'Principio de Pascal',
    description: 'Varios tubos con pistones conectados: cómo se transmite una fuerza aplicada sobre uno de ellos.',
    available: false,
    formulaIds: ['presion', 'principio-de-pascal'],
  },
  {
    id: 'empuje',
    sectionId: 'fluidos-y-periodico',
    title: 'Empuje hidrostático',
    description: 'Un estanque con objetos sueltos o apilados: cuánto se sumerge cada uno y cuánto sube el nivel.',
    available: false,
    formulaIds: ['densidad', 'empuje'],
  },
]

export function simulationsForSection(sectionId: string): Simulation[] {
  return simulations.filter((simulation) => simulation.sectionId === sectionId)
}
