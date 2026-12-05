import { useState } from 'react'
import { Sim, Source, Stats } from '../components/ui'
import { bytes, nf } from '../lib/format'

/** Précision p → m = 2ᵖ registres, erreur-type 1,04/√m, mémoire m × 6 bits. */
export function HllPrecision() {
  const [p, setP] = useState(14)
  const m = 2 ** p
  return (
    <Sim>
      <label className="text-sm text-slate-500">
        précision p = <b className="text-slate-800">{p}</b>{' '}
        <input type="range" min={4} max={18} value={p} onChange={(e) => setP(+e.target.value)} className="align-middle accent-sky-600" />
      </label>
      <Stats
        items={[
          ['registres m = 2ᵖ', nf(m)],
          ['erreur-type', `±${nf(104 / Math.sqrt(m), 2)} %`],
          ['mémoire dense', bytes((m * 6) / 8)],
        ]}
      />
      <Source>
        Redis fixe p = 14 : 16 384 registres de 6 bits = 12 288 octets + 16 octets d'en-tête = 12 304 octets (STRLEN mesuré), quelle
        que soit la cardinalité.
      </Source>
    </Sim>
  )
}
