export interface Formula {
  id: string
  sectionId: string
  name: string
  latex: string
  description: string
  derivationAvailable: boolean
}

export const formulas: Formula[] = [
  {
    id: 'mru-posicion',
    sectionId: 'cinematica',
    name: 'Posición en MRU',
    latex: 'x = x_0 + v \\cdot t',
    description: 'Posición de un móvil que se desplaza con velocidad constante.',
    derivationAvailable: false,
  },
  {
    id: 'mruv-velocidad',
    sectionId: 'cinematica',
    name: 'Velocidad en MRUV',
    latex: 'v = v_0 + a \\cdot t',
    description: 'Velocidad de un móvil que se desplaza con aceleración constante.',
    derivationAvailable: false,
  },
  {
    id: 'mruv-posicion',
    sectionId: 'cinematica',
    name: 'Posición en MRUV',
    latex: 'x = x_0 + v_0 \\cdot t + \\frac{1}{2} a \\cdot t^2',
    description: 'Posición de un móvil que se desplaza con aceleración constante.',
    derivationAvailable: false,
  },
  {
    id: 'ecuacion-complementaria',
    sectionId: 'cinematica',
    name: 'Ecuación complementaria',
    latex: 'v^2 = v_0^2 + 2a (x - x_0)',
    description: 'Relaciona la velocidad final con la posición, sin depender del tiempo.',
    derivationAvailable: true,
  },
  {
    id: 'tiro-oblicuo-x',
    sectionId: 'cinematica',
    name: 'Posición horizontal (tiro oblicuo)',
    latex: 'x = x_0 + v_0 \\cos\\theta \\cdot t',
    description: 'Componente horizontal de la posición en un tiro oblicuo (velocidad horizontal constante).',
    derivationAvailable: false,
  },
  {
    id: 'tiro-oblicuo-y',
    sectionId: 'cinematica',
    name: 'Posición vertical (tiro oblicuo)',
    latex: 'y = y_0 + v_0 \\sin\\theta \\cdot t - \\frac{1}{2} g \\cdot t^2',
    description: 'Componente vertical de la posición en un tiro oblicuo (MRUV bajo la gravedad).',
    derivationAvailable: false,
  },
  {
    id: 'densidad',
    sectionId: 'fluidos-y-periodico',
    name: 'Densidad',
    latex: '\\rho = \\dfrac{m}{V}',
    description: 'Masa por unidad de volumen de un cuerpo o sustancia.',
    derivationAvailable: false,
  },
  {
    id: 'presion',
    sectionId: 'fluidos-y-periodico',
    name: 'Presión',
    latex: 'P = \\dfrac{F}{A}',
    description: 'Fuerza perpendicular aplicada por unidad de área.',
    derivationAvailable: false,
  },
  {
    id: 'presion-hidrostatica',
    sectionId: 'fluidos-y-periodico',
    name: 'Presión hidrostática',
    latex: 'P = P_{\\text{atm}} + \\rho \\cdot g \\cdot h',
    description: 'Presión absoluta a cierta profundidad dentro de un líquido en reposo.',
    derivationAvailable: false,
  },
  {
    id: 'principio-de-pascal',
    sectionId: 'fluidos-y-periodico',
    name: 'Principio de Pascal',
    latex: '\\dfrac{F_1}{A_1} = \\dfrac{F_2}{A_2}',
    description: 'Una presión aplicada a un fluido encerrado se transmite igual a todos sus puntos.',
    derivationAvailable: false,
  },
  {
    id: 'empuje',
    sectionId: 'fluidos-y-periodico',
    name: 'Empuje (principio de Arquímedes)',
    latex: 'E = \\rho_{L} \\cdot g \\cdot V_{s}',
    description: 'Fuerza hacia arriba que un líquido ejerce sobre la parte sumergida de un cuerpo.',
    derivationAvailable: false,
  },
]

export function formulasForSection(sectionId: string): Formula[] {
  return formulas.filter((formula) => formula.sectionId === sectionId)
}
