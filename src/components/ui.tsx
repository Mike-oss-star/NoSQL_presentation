import type { ButtonHTMLAttributes, ReactNode } from 'react'

/** Cadre d'un simulateur. */
export function Sim({ children }: { children: ReactNode }) {
  return <div data-zoom className="not-prose my-6 rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">{children}</div>
}

/** Rangée de contrôles. */
export function Controls({ children }: { children: ReactNode }) {
  return <div className="my-3 flex flex-wrap items-center gap-2">{children}</div>
}

/** Boutons : « primary » reprend le vert du bouton Soumettre de learning. */
export function Button({ variant = 'secondary', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' }) {
  const look =
    variant === 'primary'
      ? 'bg-green-800 font-bold text-green-100 hover:bg-green-700'
      : 'border border-gray-300 bg-white text-gray-700 hover:bg-sky-50 hover:text-sky-800'
  return (
    <button
      type="button"
      className={`min-h-11 cursor-pointer rounded-lg px-3 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-400 ${look} ${className}`}
      {...props}
    />
  )
}

export const inputClass =
  'min-h-11 rounded-lg border border-gray-300 bg-white px-3 py-2 text-base text-gray-800 focus-visible:outline-2 focus-visible:outline-sky-600'

/** Petites cases de chiffres clés. */
export function Stats({ items }: { items: [ReactNode, ReactNode][] }) {
  return (
    <div className="my-3 grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-2">
      {items.map(([label, value], i) => (
        <div key={i} className="rounded-lg border border-gray-200 bg-slate-50 px-3 py-2">
          <div className="text-xs text-slate-500">{label}</div>
          <div className="text-xl whitespace-nowrap text-slate-800">{value}</div>
        </div>
      ))}
    </div>
  )
}

/** Message d'un simulateur : vert (juste), rouge (erreur), bleu (information). */
export function Note({ tone, children }: { tone: 'ok' | 'bad' | 'info'; children: ReactNode }) {
  const look = {
    ok: 'border-l-green-900 bg-green-50',
    bad: 'border-l-red-900 bg-red-50',
    info: 'border-l-sky-600 bg-sky-50',
  }[tone]
  return (
    <div aria-live="polite" className={`my-3 rounded border-l-4 px-4 py-2 text-slate-700 ${look}`}>
      {children}
    </div>
  )
}

/** Légende ou source sous un graphique. */
export function Source({ children }: { children: ReactNode }) {
  return <p className="mt-1 text-sm text-slate-500">{children}</p>
}
