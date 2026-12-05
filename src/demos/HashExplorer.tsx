import { useState } from 'react'
import { inputClass, Sim } from '../components/ui'
import { h32 } from '../lib/hash'

const bits = (x: number) => x.toString(2).padStart(32, '0')

/** Tapez un identifiant : son empreinte de 32 bits, et celle d'un identifiant presque identique. */
export function HashExplorer({ initial = 'user:4815' }: { initial?: string }) {
  const [a, setA] = useState(initial)
  const b = a.slice(0, -1) + String.fromCharCode((a.charCodeAt(a.length - 1) || 47) + 1)
  const ha = bits(h32(a, 0))
  const hb = bits(h32(b, 0))
  const diff = [...ha].filter((c, i) => c !== hb[i]).length
  const zeros = ha.indexOf('1') === -1 ? 32 : ha.indexOf('1')
  const row = (label: string, h: string, other?: string) => (
    <div className="grid gap-1 sm:grid-cols-[10rem_1fr] sm:items-center">
      <code className="truncate text-sm">{label}</code>
      <div className="flex flex-wrap gap-1 font-mono text-[15px]">
        {[0, 1, 2, 3, 4, 5, 6, 7].map((g) => (
          <span key={g} className="rounded bg-slate-100 px-1">
            {[...h.slice(g * 4, g * 4 + 4)].map((c, i) => (
              <span key={i} className={other && other[g * 4 + i] !== c ? 'font-semibold text-red-700' : ''}>{c}</span>
            ))}
          </span>
        ))}
      </div>
    </div>
  )
  return (
    <Sim>
      <label className="text-sm text-slate-500">
        identifiant <input className={`${inputClass} w-56`} value={a} onChange={(e) => setA(e.target.value)} />
      </label>
      <div className="mt-3 grid gap-2">
        {row(`h("${a}")`, ha)}
        {row(`h("${b}")`, hb, ha)}
      </div>
      <p className="mt-3 text-sm text-slate-600">
        Déterministe : même entrée, même empreinte. Uniforme : un caractère changé modifie {diff} bits sur 32 (en rouge), environ la moitié.
        Zéros en tête de la première empreinte : <b className="font-medium">{zeros}</b>.
      </p>
    </Sim>
  )
}
