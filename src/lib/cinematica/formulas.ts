/**
 * Every formula the kinematics engine can use to solve a variable, as a LaTeX
 * template. The symbols are the generic ones of a single axis (x, v, a); the
 * UI swaps in the axis letter and subscripts (y, v_{0y}…) when it shows them.
 */
export const FORMULAS = {
  // Velocity relation of an MRUV block: v_f = v_0 + a·Δt
  vf_v0_a_dt: 'v_f = v_0 + a\\,\\Delta t',
  v0_vf_a_dt: 'v_0 = v_f - a\\,\\Delta t',
  a_v0_vf_dt: 'a = \\dfrac{v_f - v_0}{\\Delta t}',
  dt_v0_vf_a: '\\Delta t = \\dfrac{v_f - v_0}{a}',
  // With a = 0 the velocity doesn't change.
  vf_mru: 'v_f = v_0',
  v0_mru: 'v_0 = v_f',

  // Displacement relation of an MRUV block: Δx = v_0·Δt + ½·a·Δt²
  dx_v0_a_dt: '\\Delta x = v_0\\,\\Delta t + \\tfrac{1}{2}\\,a\\,\\Delta t^2',
  dx_vf_a_dt: '\\Delta x = v_f\\,\\Delta t - \\tfrac{1}{2}\\,a\\,\\Delta t^2',
  dx_v0_vf_dt: '\\Delta x = \\dfrac{v_0 + v_f}{2}\\,\\Delta t',
  dx_v0_vf_a: '\\Delta x = \\dfrac{v_f^2 - v_0^2}{2\\,a}',
  v0_dx_a_dt: 'v_0 = \\dfrac{\\Delta x}{\\Delta t} - \\tfrac{1}{2}\\,a\\,\\Delta t',
  vf_dx_v0_dt: 'v_f = \\dfrac{2\\,\\Delta x}{\\Delta t} - v_0',
  v0_dx_vf_dt: 'v_0 = \\dfrac{2\\,\\Delta x}{\\Delta t} - v_f',
  dt_dx_v0_vf: '\\Delta t = \\dfrac{2\\,\\Delta x}{v_0 + v_f}',
  dt_dx_v0: '\\Delta t = \\dfrac{\\Delta x}{v_0}',
  dt_dx_vf: '\\Delta t = \\dfrac{\\Delta x}{v_f}',
  dt_cuadratica_v0: '\\tfrac{1}{2}\\,a\\,\\Delta t^2 + v_0\\,\\Delta t - \\Delta x = 0',
  dt_cuadratica_vf: '\\tfrac{1}{2}\\,a\\,\\Delta t^2 - v_f\\,\\Delta t + \\Delta x = 0',

  // Sums inside a segment.
  tf_t0_dt: 't_f = t_0 + \\Delta t',
  t0_tf_dt: 't_0 = t_f - \\Delta t',
  dt_t0_tf: '\\Delta t = t_f - t_0',
  xf_x0_dx: 'x_f = x_0 + \\Delta x',
  x0_xf_dx: 'x_0 = x_f - \\Delta x',
  dx_x0_xf: '\\Delta x = x_f - x_0',

  // Continuity between consecutive segments: the end of one is the start of the next.
  continuidad: '\\text{continuidad}',
} as const

export type FormulaId = keyof typeof FORMULAS
