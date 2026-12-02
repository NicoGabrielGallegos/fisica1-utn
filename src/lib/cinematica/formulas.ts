/**
 * Every formula the kinematics engine can use to solve a variable, as a LaTeX
 * template with placeholders:
 *
 * - `@x0 @xf @dx @v0 @vf @a` are the per-axis quantities of the segment and
 *   `@t0 @tf @dt` its times. `formulaLatex` swaps each one for a symbol (x_0,
 *   v_{0y}, \Delta t_2…) or for its value with units.
 * - ` * ` is a product: a thin space between symbols, `\cdot` between values.
 */
export const FORMULAS = {
  // Velocity relation of an MRUV block: v_f = v_0 + a·Δt
  vf_v0_a_dt: '@vf = @v0 + @a * @dt',
  v0_vf_a_dt: '@v0 = @vf - @a * @dt',
  a_v0_vf_dt: '@a = \\dfrac{@vf - @v0}{@dt}',
  dt_v0_vf_a: '@dt = \\dfrac{@vf - @v0}{@a}',
  // With a = 0 the velocity doesn't change.
  vf_mru: '@vf = @v0',
  v0_mru: '@v0 = @vf',

  // Displacement relation of an MRUV block: Δx = v_0·Δt + ½·a·Δt²
  dx_v0_a_dt: '@dx = @v0 * @dt + \\tfrac{1}{2} * @a * @dt^2',
  dx_vf_a_dt: '@dx = @vf * @dt - \\tfrac{1}{2} * @a * @dt^2',
  dx_v0_vf_dt: '@dx = \\dfrac{@v0 + @vf}{2} * @dt',
  dx_v0_vf_a: '@dx = \\dfrac{@vf^2 - @v0^2}{2 * @a}',
  v0_dx_a_dt: '@v0 = \\dfrac{@dx}{@dt} - \\tfrac{1}{2} * @a * @dt',
  vf_dx_v0_dt: '@vf = \\dfrac{2 * @dx}{@dt} - @v0',
  v0_dx_vf_dt: '@v0 = \\dfrac{2 * @dx}{@dt} - @vf',
  dt_dx_v0_vf: '@dt = \\dfrac{2 * @dx}{@v0 + @vf}',
  dt_dx_v0: '@dt = \\dfrac{@dx}{@v0}',
  dt_dx_vf: '@dt = \\dfrac{@dx}{@vf}',
  dt_cuadratica_v0: '\\tfrac{1}{2} * @a * @dt^2 + @v0 * @dt - @dx = 0',
  dt_cuadratica_vf: '\\tfrac{1}{2} * @a * @dt^2 - @vf * @dt + @dx = 0',

  // Sums inside a segment.
  tf_t0_dt: '@tf = @t0 + @dt',
  t0_tf_dt: '@t0 = @tf - @dt',
  dt_t0_tf: '@dt = @tf - @t0',
  xf_x0_dx: '@xf = @x0 + @dx',
  x0_xf_dx: '@x0 = @xf - @dx',
  dx_x0_xf: '@dx = @xf - @x0',

  // Continuity between consecutive segments: the end of one is the start of the next.
  continuidad: '\\text{continuidad}',
} as const

export type FormulaId = keyof typeof FORMULAS

export type Marcador = 'x0' | 'xf' | 'dx' | 'v0' | 'vf' | 'a' | 't0' | 'tf' | 'dt'

const MARCADOR = /@(x0|xf|dx|v0|vf|a|t0|tf|dt)(\^2)?/g

/** Formulas whose unknown is a root of a quadratic: they read "… = 0". */
export function esCuadratica(id: FormulaId): boolean {
  return id === 'dt_cuadratica_v0' || id === 'dt_cuadratica_vf'
}

/**
 * LaTeX of a formula with every placeholder replaced by `reemplazo`, which is
 * told whether the placeholder is squared (a value then needs parentheses).
 * With `entreValores`, products become `\cdot` (needed between numbers with
 * units); otherwise a thin space, as usual between symbols.
 */
export function formulaLatex(
  id: FormulaId,
  reemplazo: (marcador: Marcador, alCuadrado: boolean) => string,
  entreValores = false,
): string {
  return FORMULAS[id]
    .replace(MARCADOR, (_, m: Marcador, cuadrado?: string) => reemplazo(m, Boolean(cuadrado)) + (cuadrado ?? ''))
    .replaceAll(' * ', entreValores ? ' \\cdot ' : '\\,')
}
