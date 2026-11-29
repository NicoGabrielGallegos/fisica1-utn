/**
 * Small stroke icons, drawn in `currentColor` so they follow the text color.
 * Paths adapted from Lucide (ISC license).
 */

const PROPS = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
} as const

/** Crosshair: "center the camera and follow again". */
export function IconoLocalizar({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg {...PROPS} className={className}>
      <path d="M2 12h3M19 12h3M12 2v3M12 19v3" />
      <circle cx={12} cy={12} r={7} />
      <circle cx={12} cy={12} r={3} />
    </svg>
  )
}

/** Padlock, closed (locked quantity) or open. */
export function IconoCandado({ cerrado, className = 'h-3.5 w-3.5' }: { cerrado: boolean; className?: string }) {
  return (
    <svg {...PROPS} className={className}>
      <rect x={4} y={11} width={16} height={10} rx={2} />
      <path d={cerrado ? 'M8 11V7a4 4 0 0 1 8 0v4' : 'M8 11V7a4 4 0 0 1 7.9-.9'} />
    </svg>
  )
}

export function IconoEngranaje({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg {...PROPS} className={className}>
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx={12} cy={12} r={3} />
    </svg>
  )
}
