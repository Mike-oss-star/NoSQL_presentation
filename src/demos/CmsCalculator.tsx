import { useState } from 'react'
import { inputClass, Sim, Source } from '../components/ui'
import { bytes, nf } from '../lib/format'

/** w et d selon ε et δ, dans la convention classique et dans celle de RedisBloom. */
export function CmsCalculator() {
  const [eps, setEps] = useState(0.001)
  const [delta, setDelta] = useState(0.01)
  const rows: [string, number, number][] = [
    ['Classique', Math.ceil(Math.E / eps), Math.ceil(Math.log(1 / delta))],
    ['RedisBloom', Math.ceil(2 / eps), Math.ceil(Math.log2(1 / delta))],
  ]
  return (
    <Sim>
      <div className="flex flex-wrap items-center gap-3">
        <label className="text-sm text-slate-500">
          ε (erreur relative au total N){' '}
          <select value={eps} onChange={(e) => setEps(+e.target.value)} className={inputClass}>
            {[0.01, 0.001, 0.0001].map((v) => <option key={v} value={v}>{nf(v, 4)}</option>)}
          </select>
        </label>
        <label className="text-sm text-slate-500">
          δ (probabilité de dépasser){' '}
          <select value={delta} onChange={(e) => setDelta(+e.target.value)} className={inputClass}>
            {[0.1, 0.01, 0.001].map((v) => <option key={v} value={v}>{nf(v, 3)}</option>)}
          </select>
        </label>
      </div>
      <table className="my-3 w-full text-sm">
        <thead>
          <tr className="text-left text-cyan-700">
            <th className="py-1">Convention</th><th className="text-right">w</th><th className="text-right">d</th><th className="text-right">mémoire (4 o/compteur)</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, w, d]) => (
            <tr key={name} className="even:bg-slate-50">
              <td className="py-1">{name}</td><td className="text-right">{nf(w)}</td><td className="text-right">{d}</td><td className="text-right">{bytes(w * d * 4)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Source>
        Cormode et Muthukrishnan : w = ⌈e/ε⌉, d = ⌈ln(1/δ)⌉. RedisBloom (CMS.INITBYPROB) : w = ⌈2/ε⌉, d = ⌈log₂(1/δ)⌉, vérifié avec
        CMS.INFO.
      </Source>
    </Sim>
  )
}
