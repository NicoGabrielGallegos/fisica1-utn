import { IconoLocalizar } from '../iconos'

/** Top-right button shown once the user moved a canvas by hand, to go back to automatic framing. */
export default function BotonReencuadrar({ onClick, title }: { onClick: () => void; title: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Reencuadrar"
      title={title}
      className="absolute top-2 right-2 rounded-md border border-neutral-300 bg-white/90 p-1.5 text-neutral-600 transition hover:border-sky-400 hover:text-sky-600 dark:border-neutral-600 dark:bg-neutral-900/90 dark:text-neutral-300 dark:hover:border-sky-500 dark:hover:text-sky-400"
    >
      <IconoLocalizar />
    </button>
  )
}
