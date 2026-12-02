import { numeroLatex } from '../formato'
import { esCuadratica, formulaLatex, type Marcador } from './formulas'
import type { Eje, Paso, ValoresTramo, Variable } from './motor'
import { simboloDe, unidadSIDe, variableDeMarcador, type Notacion } from './notacion'

/** The value of a variable among a resolution's segments, if known. */
export function valorDe(tramos: ValoresTramo[], v: Variable): number | undefined {
  const tramo = tramos[v.tramo]
  if (!tramo) return undefined
  return v.eje === undefined ? tramo[v.magnitud] : tramo.ejes[v.eje]?.[v.magnitud]
}

/** A value with its SI unit, e.g. `4\,\text{m/s}`; in parentheses when negative or squared. */
export function valorConUnidad(valor: number, v: Variable, cifras = 4, entreParentesis = false): string {
  const texto = `${numeroLatex(valor, cifras)}\\,${unidadSIDe(v)}`
  return entreParentesis || valor < 0 ? `\\left(${texto}\\right)` : texto
}

/**
 * One solving step as a single LaTeX line: the formula in symbols, the same
 * with the values substituted (SI, 4 significant figures) and the result.
 * A Δt from a quadratic shows the equation with values and then the root
 * used, plus the other valid roots if there are any. Continuity steps return
 * null: with numbered instants they're just the same symbol (see notacion.ts).
 */
export function pasoLatex(paso: Paso, tramos: ValoresTramo[], notacion: Notacion): string | null {
  if (paso.formula === 'continuidad') return null
  const tramo = paso.variable.tramo
  const eje: Eje = paso.eje ?? paso.variable.eje ?? 'x'
  const variableDe = (m: Marcador) => variableDeMarcador(m, tramo, eje)
  const esIncognita = (v: Variable) => v.magnitud === paso.variable.magnitud && v.eje === paso.variable.eje
  const simbolo = (m: Marcador) => simboloDe(variableDe(m), notacion)
  const sustituido = (m: Marcador, alCuadrado: boolean) => {
    const v = variableDe(m)
    const x = valorDe(tramos, v)
    return esIncognita(v) || x === undefined ? simboloDe(v, notacion) : valorConUnidad(x, v, 4, alCuadrado)
  }

  const resultado = `${simboloDe(paso.variable, notacion)} = ${valorConUnidad(paso.valor, paso.variable)}`
  const conSimbolos = formulaLatex(paso.formula, simbolo)
  const conValores = formulaLatex(paso.formula, sustituido, true)

  if (esCuadratica(paso.formula)) {
    const otras = (paso.raices ?? []).filter((_, i) => i !== paso.raizElegida)
    const nota =
      otras.length > 0
        ? `\\quad \\text{(la otra raíz es } ${otras.map((r) => valorConUnidad(r, paso.variable)).join(',\\ ')}\\text{)}`
        : ''
    return `\\begin{aligned} &${conSimbolos} \\\\ &${conValores} \\\\ &\\Rightarrow\\ ${resultado}${nota} \\end{aligned}`
  }

  const ladoDerecho = (latex: string) => latex.slice(latex.indexOf(' = ') + 3)
  const valores = ladoDerecho(conValores)
  const resultadoDerecho = ladoDerecho(resultado)
  // "v_f = v_0 = 4 m/s": nothing to compute in between.
  const intermedio = valores === resultadoDerecho ? '' : ` = ${valores}`
  return `${conSimbolos}${intermedio} = ${resultadoDerecho}`
}
