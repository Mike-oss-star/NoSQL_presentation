import { useEffect, useState, type ReactNode } from 'react'

const key = (id: string) => `vote:${id}`
function read(id: string): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(key(id)) ?? '{}')
  } catch {
    return {}
  }
}

/**
 * Vote à main levée : le présentateur reporte le nombre de mains pour chaque réponse.
 * Les comptes restent dans ce navigateur ; `compare` affiche à côté ceux d'un vote précédent.
 *
 * @example
 * <Vote id="debut" choices={{ A: 'Tout stocker', C: 'Probabiliste' }} />
 * <Vote id="fin" compare="debut" choices={…} answer={<p>Lecture nuancée…</p>} />
 */
export function Vote(props: { id: string; choices: Record<string, ReactNode>; compare?: string; answer?: ReactNode }) {
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [before, setBefore] = useState<Record<string, number>>({})
  const [shown, setShown] = useState(false)
  useEffect(() => {
    setCounts(read(props.id))
    const sync = () => props.compare && setBefore(read(props.compare))
    sync()
    window.addEventListener('votes', sync)
    return () => window.removeEventListener('votes', sync)
  }, [props.id, props.compare])

  const change = (k: string, d: number) => {
    const next = { ...counts, [k]: Math.max(0, (counts[k] ?? 0) + d) }
    setCounts(next)
    try {
      localStorage.setItem(key(props.id), JSON.stringify(next))
    } catch {
      /* stockage indisponible : le vote reste à l'écran */
    }
    window.dispatchEvent(new Event('votes'))
  }
  const total = Object.values(counts).reduce((s, x) => s + x, 0)
  const totalBefore = Object.values(before).reduce((s, x) => s + x, 0)

  return (
    <div data-zoom className="not-prose my-3">
      <div className="grid gap-2">
        {Object.entries(props.choices).map(([k, label]) => {
          const n = counts[k] ?? 0
          const b = before[k] ?? 0
          return (
            <div key={k} className="grid grid-cols-[2.2rem_1fr_auto] items-center gap-3 rounded-xl border border-gray-200 bg-white p-2 shadow-sm">
              <span className="grid size-9 place-items-center rounded-full bg-amber-400 font-bold text-slate-900">{k}</span>
              <div>
                <div>{label}</div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full bg-sky-600 transition-all" style={{ width: total ? `${(n / total) * 100}%` : 0 }} />
                </div>
                {props.compare && totalBefore > 0 && (
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100" title="vote du début">
                    <div className="h-full bg-slate-400" style={{ width: `${(b / totalBefore) * 100}%` }} />
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1">
                <button type="button" aria-label={`Retirer une voix à ${k}`} onClick={() => change(k, -1)} className="size-9 cursor-pointer rounded-lg border border-gray-300 hover:bg-sky-50">−</button>
                <span className="w-10 text-center text-lg tabular-nums">{n}</span>
                <button type="button" aria-label={`Ajouter une voix à ${k}`} onClick={() => change(k, 1)} className="size-9 cursor-pointer rounded-lg border border-gray-300 hover:bg-sky-50">+</button>
              </div>
            </div>
          )
        })}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-slate-500">
        <span>{total} vote{total > 1 ? 's' : ''}</span>
        {props.compare && totalBefore > 0 && <span>barre grise : vote du début ({totalBefore})</span>}
        {total > 0 && (
          <button type="button" className="cursor-pointer rounded px-2 hover:bg-gray-50" onClick={() => Object.keys(counts).forEach((k) => change(k, -(counts[k] ?? 0)))}>
            Remettre à zéro
          </button>
        )}
        {props.answer && (
          <button type="button" className="cursor-pointer rounded-lg bg-green-800 px-3 py-1 font-bold text-green-100 hover:bg-green-700" onClick={() => setShown((s) => !s)}>
            {shown ? 'Masquer la réponse' : 'Afficher la réponse'}
          </button>
        )}
      </div>
      {shown && <div className="mt-2 rounded border-l-4 border-l-green-900 bg-green-50 px-4 py-2 text-slate-700">{props.answer}</div>}
    </div>
  )
}
