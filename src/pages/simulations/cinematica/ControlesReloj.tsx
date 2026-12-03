import { InlineMath } from 'react-katex'
import Slider from '../../../components/controles/Slider'
import type { useReloj } from '../../../hooks/useReloj'
import { VELOCIDADES_RELOJ } from './comun'

function IconoPlay({ pausa }: { pausa: boolean }) {
  return (
    <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor" aria-hidden>
      {pausa ? <path d="M4 3h3v10H4zM9 3h3v10H9z" /> : <path d="M4 2.5v11l9-5.5z" />}
    </svg>
  )
}

/** Play/pause, the time bar, the current time and the playback speed of a kinematics simulation. */
export default function ControlesReloj({
  reloj,
  inicio,
  fin,
  habilitado,
  tLatex,
}: {
  reloj: ReturnType<typeof useReloj>
  inicio: number
  fin: number
  habilitado: boolean
  /** The current time, already formatted in the chosen unit (`t = 2.5\ \text{s}`). */
  tLatex: string
}) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={reloj.alternar}
        disabled={!habilitado}
        aria-label={reloj.reproduciendo ? 'Pausar' : 'Reproducir'}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-600 text-white transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <IconoPlay pausa={reloj.reproduciendo} />
      </button>
      <div className="min-w-40 flex-1">
        <Slider value={reloj.t} min={inicio} max={fin} onChange={reloj.irA} ariaLabel="Tiempo" />
      </div>
      <span className="w-28 text-sm text-neutral-700 tabular-nums dark:text-neutral-300">
        <InlineMath math={tLatex} />
      </span>
      <label className="flex items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400">
        Velocidad
        <select
          value={reloj.velocidad}
          onChange={(e) => reloj.setVelocidad(Number(e.target.value))}
          className="rounded-md border border-neutral-300 bg-white px-2 py-1.5 text-sm text-neutral-700 dark:border-neutral-600 dark:bg-neutral-900 dark:text-neutral-300"
        >
          {VELOCIDADES_RELOJ.map((v) => (
            <option key={v} value={v}>
              ×{v}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}
