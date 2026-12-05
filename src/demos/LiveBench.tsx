import { useState } from 'react'
import { Button, inputClass, Note, Sim, Source } from '../components/ui'
import { bytes, nf, pct, short } from '../lib/format'

type Result = {
  n: number
  version: string
  set: { bytes: number; time: number; card: number }
  hll: { bytes: number; time: number; estimate: number; error: number }
  bf: { bytes: number; time: number; fp: number; queries: number; fn: number; fnChecked: number }
}

/** Mini banc d'essai lancé pendant la présentation sur le Redis local : mêmes identifiants pour les trois structures. */
export function LiveBench() {
  const [n, setN] = useState(100_000)
  const [busy, setBusy] = useState(false)
  const [r, setR] = useState<Result | null>(null)
  const [error, setError] = useState<string | null>(null)

  const run = async () => {
    setBusy(true)
    setError(null)
    try {
      const res = await (await fetch('api/bench', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ n }) })).json()
      if (res.ok) setR(res.result)
      else setError(res.error)
    } catch {
      setError('Pas de serveur Redis derrière cette page : lancez-la avec « npm run dev » et démarrez le conteneur redis-proba.')
    }
    setBusy(false)
  }

  const rows = r
    ? [
        { label: 'SET exact', color: 'bg-exact', bytes: r.set.bytes, time: r.set.time, result: `SCARD = ${nf(r.set.card)} (exact)` },
        { label: 'HyperLogLog', color: 'bg-hll', bytes: r.hll.bytes, time: r.hll.time, result: `PFCOUNT = ${nf(r.hll.estimate)} (erreur ${nf(r.hll.error, 2)} %)` },
        { label: 'Bloom (p = 1 %)', color: 'bg-bloom', bytes: r.bf.bytes, time: r.bf.time, result: `${nf(r.bf.fp)} FP / ${nf(r.bf.queries)} absents (${pct(r.bf.fp / r.bf.queries)}) · ${r.bf.fn} FN` },
      ]
    : []
  const max = Math.max(...rows.map((x) => x.bytes), 1)

  return (
    <Sim>
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-sm text-slate-500">
          identifiants uniques{' '}
          <select value={n} onChange={(e) => setN(+e.target.value)} className={inputClass}>
            {[10_000, 100_000, 500_000, 1_000_000].map((v) => (
              <option key={v} value={v}>{short(v)}</option>
            ))}
          </select>
        </label>
        <Button variant="primary" disabled={busy} onClick={run}>
          {busy ? 'Mesure en cours…' : '▶ Lancer la mesure sur Redis'}
        </Button>
      </div>
      {error && <Note tone="bad">{error}</Note>}
      {r && (
        <>
          <div className="mt-4 grid grid-cols-[max-content_1fr] items-center gap-x-3 gap-y-2">
            {rows.map((x) => (
              <div key={x.label} className="contents">
                <span className="whitespace-nowrap">{x.label}</span>
                <div className="relative h-8">
                  {/* échelle linéaire : la barre HLL est presque invisible, c'est le message */}
                  <div className={`h-full rounded-r ${x.color}`} style={{ width: `${Math.max(0.4, (x.bytes / max) * 100)}%` }} />
                  <span className="absolute top-1/2 -translate-y-1/2 pl-2 whitespace-nowrap" style={{ left: `${Math.min(80, Math.max(0.4, (x.bytes / max) * 100))}%` }}>
                    <b className="font-medium">{bytes(x.bytes)}</b>
                  </span>
                </div>
              </div>
            ))}
          </div>
          <table className="mt-3 w-full text-sm">
            <thead>
              <tr className="text-left text-cyan-700">
                <th className="py-1 font-medium">Structure</th>
                <th className="text-right font-medium">MEMORY USAGE</th>
                <th className="text-right font-medium">insertion</th>
                <th className="pl-4 font-medium">résultat</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((x) => (
                <tr key={x.label} className="even:bg-slate-50">
                  <td className="py-1">{x.label}</td>
                  <td className="text-right">{bytes(x.bytes)}</td>
                  <td className="text-right whitespace-nowrap">{nf(x.time, 2)} s</td>
                  <td className="pl-4">{x.result}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Source>
            Mesuré à l'instant sur Redis {r.version}, {nf(r.n)} identifiants (graine 42), échelle linéaire. SET : {nf(r.set.bytes / r.n, 1)} o/élément ;
            Bloom {nf(r.set.bytes / r.bf.bytes)} fois plus petit ; faux négatifs vérifiés sur {nf(r.bf.fnChecked)} éléments insérés.
          </Source>
        </>
      )}
    </Sim>
  )
}
