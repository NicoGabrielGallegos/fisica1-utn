import { useEffect, useState, type ReactNode } from 'react'
import Breadcrumb, { type BreadcrumbItem } from './Breadcrumb'
import { IconoCerrar, IconoMenu, IconoPanelLateral } from './iconos'
import MenuLateral, { type ContenidoMenu } from './MenuLateral'

const CLAVE_COLAPSADO = 'menu-lateral-colapsado'

const BOTON_ICONO =
  'rounded-md p-1.5 text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-800 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-200'

/**
 * Shell of every page inside a unit: the breadcrumbs in a thin band right
 * under the navbar, the unit's side menu and the page's content.
 *
 * - On wide screens the menu is a sidebar that collapses to a narrow rail
 *   (remembered across pages and visits).
 * - On narrow screens it's hidden, and a button in the breadcrumb band opens
 *   it as a drawer over the page.
 *
 * `ancho="lectura"` centers the content at a comfortable reading width;
 * `"completo"` lets it use all the room left (simulations).
 */
export default function PaginaUnidad({
  migas,
  menu,
  ancho = 'lectura',
  children,
}: {
  migas: BreadcrumbItem[]
  menu?: ContenidoMenu
  ancho?: 'lectura' | 'completo'
  children: ReactNode
}) {
  const [colapsado, setColapsado] = useState(() => localStorage.getItem(CLAVE_COLAPSADO) === '1')
  const [cajonAbierto, setCajonAbierto] = useState(false)

  function alternarColapsado() {
    localStorage.setItem(CLAVE_COLAPSADO, colapsado ? '0' : '1')
    setColapsado(!colapsado)
  }

  useEffect(() => {
    if (!cajonAbierto) return
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCajonAbierto(false)
    }
    document.addEventListener('keydown', alTeclear)
    return () => document.removeEventListener('keydown', alTeclear)
  }, [cajonAbierto])

  return (
    <div className="flex flex-1 flex-col">
      <div className="border-b border-neutral-200 bg-neutral-50/70 dark:border-neutral-800 dark:bg-neutral-900/40">
        <div className="flex items-center gap-2 px-4 py-1.5 sm:px-6">
          {menu && (
            <button
              type="button"
              onClick={() => setCajonAbierto(true)}
              aria-label="Abrir el menú de la unidad"
              title="Menú de la unidad"
              className={`${BOTON_ICONO} -ml-1.5 lg:hidden`}
            >
              <IconoMenu />
            </button>
          )}
          <Breadcrumb items={migas} />
        </div>
      </div>

      <div className="flex flex-1">
        {menu && (
          <aside
            className={`hidden shrink-0 border-r border-neutral-200 transition-[width] duration-200 lg:block dark:border-neutral-800 ${
              colapsado ? 'w-12' : 'w-64'
            }`}
          >
            <div className="sticky top-0 max-h-dvh overflow-y-auto">
              <div className={`flex px-2 pt-3 ${colapsado ? 'justify-center' : 'justify-end'}`}>
                <button
                  type="button"
                  onClick={alternarColapsado}
                  aria-expanded={!colapsado}
                  aria-label={colapsado ? 'Mostrar el menú' : 'Ocultar el menú'}
                  title={colapsado ? 'Mostrar el menú' : 'Ocultar el menú'}
                  className={BOTON_ICONO}
                >
                  <IconoPanelLateral abierto={!colapsado} />
                </button>
              </div>
              {!colapsado && (
                <div className="px-3 pb-8">
                  <MenuLateral contenido={menu} />
                </div>
              )}
            </div>
          </aside>
        )}

        <div className="min-w-0 flex-1 px-4 pt-8 pb-16 sm:px-6 lg:px-8">
          {ancho === 'lectura' ? <div className="mx-auto max-w-4xl">{children}</div> : children}
        </div>
      </div>

      {menu && cajonAbierto && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menú de la unidad">
          <div className="absolute inset-0 bg-black/40" onClick={() => setCajonAbierto(false)} aria-hidden />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw] overflow-y-auto border-r border-neutral-200 bg-white px-3 pt-3 pb-8 shadow-xl dark:border-neutral-800 dark:bg-neutral-950">
            <div className="mb-3 flex justify-end">
              <button
                type="button"
                onClick={() => setCajonAbierto(false)}
                aria-label="Cerrar el menú"
                className={BOTON_ICONO}
              >
                <IconoCerrar />
              </button>
            </div>
            <MenuLateral contenido={menu} onNavegar={() => setCajonAbierto(false)} />
          </div>
        </div>
      )}
    </div>
  )
}
