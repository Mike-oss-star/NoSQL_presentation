import { useState } from 'react'
import { inputClass, Sim, Source, Stats } from '../components/ui'
import { last } from '../data/measures'
import { bytes, nf } from '../lib/format'

/** m = −n ln p / (ln 2)², k = (m/n) ln 2, comparés au SET Redis mesuré. */
export function BloomCalculator() {
  const [n, setN] = useState(1_000_000)
  const [p, setP] = useState(0.01)
  const m = Math.ceil((-n * Math.log(p)) / Math.LN2 ** 2)
  const k = Math.max(1, Math.round((m / n) * Math.LN2))
  const set = n * last.bpe
  return (
    <Sim>
      <div className="flex flex-wrap items-center gap-3">
        <label className="text-sm text-slate-500">
          n éléments{' '}
          <input type="number" min={1} step={1000} value={n} onChange={(e) => setN(Math.max(1, +e.target.value || 1))} className={`${inputClass} w-36`} />
        </label>
        <label className="text-sm text-slate-500">
          p cible{' '}
          <select value={p} onChange={(e) => setP(+e.target.value)} className={inputClass}>
            <option value={0.1}>10 %</option>
            <option value={0.01}>1 %</option>
            <option value={0.001}>0,1 %</option>
            <option value={0.0001}>0,01 %</option>
          </select>
        </label>
      </div>
      <Stats
        items={[
          ['m = −n ln p / (ln 2)²', `${nf(m)} bits`],
          ['k = (m/n) ln 2', k],
          ['mémoire du filtre', bytes(m / 8)],
          [`SET Redis (${nf(last.bpe, 1)} o/élém. mesurés)`, bytes(set)],
        ]}
      />
      <Source>
        Soit {nf(m / n, 1)} bits par élément, quelle que soit la taille des identifiants : {nf(set / (m / 8))} fois moins que le
        SET. Le SET est extrapolé à partir de la mesure à {nf(last.n)} éléments.
      </Source>
    </Sim>
  )
}
