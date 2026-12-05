import { useEffect, useRef, useState, type ReactNode } from 'react'

type Entry = { id: string; title: string; level: number }

/**
 * Carte « prose » blanche et table des matières collante à droite (packages/components/src/Page.tsx).
 * La table des matières est construite à partir des titres h1 à h3 de la page.
 */
export function Page({ children }: { children: ReactNode }) {
  const main = useRef<HTMLElement>(null)
  const [entries, setEntries] = useState<Entry[]>([])
  const [active, setActive] = useState(0)
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    const headings = [...main.current!.querySelectorAll<HTMLElement>('h1[id], h2[id], h3[id]')]
    setEntries(headings.map((h) => ({ id: h.id, title: h.textContent ?? '', level: Number(h.tagName[1]) })))
    const onScroll = () => {
      const index = headings.findLastIndex((h) => h.getBoundingClientRect().top <= 100)
      setActive(Math.max(index, 0))
    }
    onScroll()
    document.addEventListener('scroll', onScroll, { passive: true })
    return () => document.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <div className="relative container mx-auto pb-1 xl:flex">
      <main
        ref={main}
        className={[
          'prose prose-code:before:content-none prose-code:after:content-none grow rounded-b-xl bg-white p-4 pb-40 shadow-sm sm:p-8',
          hidden ? 'max-w-none' : 'max-w-270',
        ].join(' ')}
      >
        {children}
      </main>
      <aside className="sticky top-0 hidden max-w-96 text-slate-600 xl:flex xl:h-screen print:hidden">
        <button
          type="button"
          aria-label={hidden ? 'Afficher la table des matières' : 'Masquer la table des matières'}
          title={hidden ? 'Afficher la table des matières' : 'Masquer la table des matières'}
          aria-expanded={!hidden}
          className="group flex w-3 shrink-0 cursor-pointer items-center justify-center self-stretch"
          onClick={() => setHidden((h) => !h)}
        >
          <span className="flex h-10 w-2.5 items-center justify-center rounded-full bg-slate-200 text-[0.5rem] text-slate-400 transition-colors group-hover:bg-slate-300 group-hover:text-slate-700 group-focus-visible:bg-sky-200 group-focus-visible:text-sky-800">
            {hidden ? '‹' : '›'}
          </span>
        </button>
        {!hidden && (
          <nav className="max-h-full overflow-y-auto py-4 pr-4 pl-1">
            <h1 className="mt-2 mb-2 pl-2 text-xs font-semibold tracking-wide text-slate-400 uppercase">
              Table des matières
            </h1>
            {entries.map((entry, i) => (
              <a
                key={entry.id}
                href={`#${entry.id}`}
                className={[
                  'block border-l-4 py-2',
                  entry.level === 1 ? 'pl-2' : entry.level === 2 ? 'pl-4' : 'pl-6',
                  active === i
                    ? 'border-sky-600 bg-blue-50'
                    : 'border-transparent hover:border-slate-300 hover:bg-slate-50',
                ].join(' ')}
              >
                {entry.title}
              </a>
            ))}
          </nav>
        )}
      </aside>
    </div>
  )
}
