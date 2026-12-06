import { useRef, useState, type ReactNode } from 'react'
import { Button, Controls, Sim, Source, Stats } from '../components/ui'
import { h32 } from '../lib/hash'
import { nf } from '../lib/format'

const alpha = (m: number) => (m === 16 ? 0.673 : m === 32 ? 0.697 : m === 64 ? 0.709 : 0.7213 / (1 + 1.079 / m))

/** Estimation HyperLogLog, avec correction « linear counting » pour les petites cardinalités. */
function estimate(registers: Uint8Array) {
  const m = registers.length
  let sum = 0
  let zeros = 0
  for (const r of registers) {
    sum += 2 ** -r
    if (r === 0) zeros++
  }
  const e = (alpha(m) * m * m) / sum
  return e <= 2.5 * m && zeros > 0 ? m * Math.log(m / zeros) : e
}

/**
 * HyperLogLog de m = 2ᵇ registres : on ajoute des identifiants « user:0 », « user:1 »…
 * @param b nombre initial de bits d'index (4 à 8)
 */
export function HyperLogLog({ b: b0 = 6 }: { b?: number }) {
  const [b, setB] = useState(b0)
  const registers = useRef(new Uint8Array(1 << b0))
  const [n, setN] = useState(0)
  const [, redraw] = useState(0)
  const [hash, setHash] = useState<ReactNode>('Insérez un élément pour voir son empreinte.')

  /** Insère user:i ; renvoie son empreinte, son registre et sa valeur ρ. */
  const insert = (i: number) => {
    const h = h32(`user:${i}`, 99)
    const index = h >>> (32 - b)
    const rest = (h << b) >>> 0
    const rho = Math.min(Math.clz32(rest) + 1, 33 - b)
    if (rho > registers.current[index]) registers.current[index] = rho
    return { h, index, rho }
  }

  const add = (count: number) => {
    let last = insert(n)
    for (let i = 1; i < count; i++) last = insert(n + i)
    setN(n + count)
    const bin = last.h.toString(2).padStart(32, '0')
    const rest = bin.slice(b)
    const z = rest.indexOf('1')
    const zeros = z < 0 ? rest : rest.slice(0, z)
    setHash(
      <>
        <span className="font-mono break-all">
          user:{n + count - 1} → <b className="text-hll">{bin.slice(0, b)}</b>│<span className="rounded-sm bg-amber-300">{zeros}</span>
          {z >= 0 && <b className="underline">1</b>}
          {z >= 0 && rest.slice(z + 1)}
        </span>
        <br />
        <span className="text-sm">
          registre {last.index} · {zeros.length} zéro{zeros.length > 1 ? 's' : ''} avant le premier 1 → valeur {last.rho}
        </span>
      </>,
    )
  }

  const reset = (newB = b) => {
    setB(newB)
    registers.current = new Uint8Array(1 << newB)
    setN(0)
    setHash('Insérez un élément pour voir son empreinte.')
  }

  const m = registers.current.length
  const e = estimate(registers.current)

  return (
    <Sim>
      <Controls>
        <label className="text-sm text-slate-500">
          b = <b className="text-slate-800">{b}</b> → m = <b className="text-slate-800">{m}</b> registres{' '}
          <input type="range" min={4} max={8} value={b} onChange={(ev) => reset(+ev.target.value)} className="align-middle accent-sky-600" />
        </label>
      </Controls>
      <Controls>
        <Button variant="primary" onClick={() => add(1)}>+1</Button>
        {[100, 10_000, 100_000].map((c) => (
          <Button key={c} onClick={() => add(c)}>+{nf(c)}</Button>
        ))}
        <Button onClick={() => { for (let i = 0; i < n; i++) insert(i); redraw((x) => x + 1); setHash(`${nf(n)} identifiants réinsérés : aucun registre n'a changé.`) }}>
          Réinsérer les mêmes
        </Button>
        <Button onClick={() => reset()}>Vider</Button>
      </Controls>
      <div className="rounded-lg border border-gray-200 bg-slate-50 px-3 py-2">{hash}</div>
      <div className="mt-3 flex h-28 items-end gap-px border-b border-gray-200" aria-label="Valeur de chaque registre">
        {Array.from(registers.current, (r, i) => (
          <i key={i} title={String(r)} className="min-h-px flex-1 rounded-t-sm bg-hll transition-all" style={{ height: `${Math.min(r, 20) * 5}%` }} />
        ))}
      </div>
      <Source>Hauteur d'une barre : valeur du registre (nombre de zéros + 1), échelle 0 à 20.</Source>
      <Stats
        items={[
          ['vrais distincts', nf(n)],
          ['estimation', nf(e)],
          ['erreur', n ? `${e >= n ? '+' : '−'}${nf((Math.abs(e - n) / n) * 100, 2)} %` : '–'],
          ['erreur-type 1,04/√m', `±${nf(104 / Math.sqrt(m), 1)} %`],
          ['mémoire (6 bits/registre)', `${nf((m * 6) / 8)} octets`],
        ]}
      />
    </Sim>
  )
}
