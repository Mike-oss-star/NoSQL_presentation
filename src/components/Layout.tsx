import type { ReactNode } from 'react'

/** Barre de navigation blanche et conteneur centré, comme apps/ecam/src/Layout.tsx. */
export function Layout({ children }: { children: ReactNode }) {
  return (
    <>
      <nav className="mx-auto mb-0.5 bg-white shadow-sm print:hidden">
        <div className="container mx-auto flex items-center justify-between gap-8">
          <a href="#" className="block p-4 text-xl font-bold text-sky-800 hover:bg-sky-50">
            learning
          </a>
          <span className="hidden p-4 text-gray-400 md:block">
            NoSQL · Structures de données probabilistes
          </span>
        </div>
      </nav>
      <div className="container mx-auto">{children}</div>
    </>
  )
}
