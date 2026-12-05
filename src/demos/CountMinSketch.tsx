import { useState, type ReactNode } from 'react'
import { Button, Controls, inputClass, Note, Sim } from '../components/ui'
import { h32 } from '../lib/hash'

/**
 * Count-Min Sketch de d lignes × w colonnes : ajouter un flux de mots, estimer une fréquence.
 * @param stream texte proposé au départ
 */
export function CountMinSketch({ d = 4, w = 12, stream = 'le chat voit le chien le chat dort le rat court' }: { d?: number; w?: number; stream?: string }) {
  const column = (word: string, row: number) => h32(word, 21 + row) % w
  const blank = () => Array.from({ length: d }, () => Array<number>(w).fill(0))
  const [grid, setGrid] = useState(blank)
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [text, setText] = useState(stream)
  const [query, setQuery] = useState('chat')
  const [shown, setShown] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ tone: 'ok' | 'bad' | 'info'; text: ReactNode } | null>(null)

  const add = () => {
    const words = text.toLowerCase().split(/[^\p{L}\p{N}-]+/u).filter(Boolean)
    const g = grid.map((r) => [...r])
    const c = { ...counts }
    for (const word of words) {
      g.forEach((row, r) => row[column(word, r)]++)
      c[word] = (c[word] ?? 0) + 1
    }
    setGrid(g)
    setCounts(c)
    const total = Object.values(c).reduce((s, x) => s + x, 0)
    setMsg({ tone: 'info', text: `${words.length} mots ajoutés, N = ${total} occurrences, ${Object.keys(c).length} mots distincts.` })
  }

  const estimate = () => {
    const word = query.trim().toLowerCase()
    if (!word) return
    setShown(word)
    const values = grid.map((row, r) => row[column(word, r)])
    const est = Math.min(...values)
    const real = counts[word] ?? 0
    setMsg({
      tone: est === real ? 'ok' : 'bad',
      text: (
        <>
          {est === real ? '✓' : '❌'} « {word} » : cases {values.join(', ')} → minimum <b>{est}</b> ; vraie fréquence {real}
          {est > real ? `, surestimation de ${est - real} due aux collisions` : ', estimation exacte'}.
        </>
      ),
    })
  }

  return (
    <Sim>
      <Controls>
        <input className={`${inputClass} w-full max-w-md`} value={text} aria-label="Flux de mots" onChange={(e) => setText(e.target.value)} />
        <Button variant="primary" onClick={add}>Ajouter le flux</Button>
        <Button onClick={() => { setGrid(blank()); setCounts({}); setShown(null); setMsg(null) }}>Vider</Button>
      </Controls>
      <Controls>
        <input className={`${inputClass} w-40`} value={query} aria-label="Mot à estimer" onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && estimate()} />
        <Button onClick={estimate}>Estimer</Button>
      </Controls>
      <div className="overflow-x-auto">
        <table className="my-3 border-collapse font-mono text-sm">
          <tbody>
            <tr>
              <td />
              {Array.from({ length: w }, (_, j) => (
                <td key={j} className="px-1 text-center text-xs text-slate-400">{j}</td>
              ))}
            </tr>
            {grid.map((row, r) => (
              <tr key={r}>
                <td className="pr-2 text-right font-sans text-slate-500">h{r + 1}</td>
                {row.map((v, j) => (
                  <td key={j} className={`min-w-8 border border-gray-200 px-1 py-1 text-center ${shown && column(shown, r) === j ? 'bg-amber-400 font-semibold' : ''}`}>
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {msg && <Note tone={msg.tone}>{msg.text}</Note>}
    </Sim>
  )
}
