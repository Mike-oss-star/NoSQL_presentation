import { useState, type ReactNode } from 'react'
import { Button, Controls, inputClass, Note, Sim, Stats } from '../components/ui'
import { h32, makeRandom } from '../lib/hash'
import { nf, pct } from '../lib/format'

const random = makeRandom(7)

/** Une adresse IPv4 au hasard. */
const randomIp = () => Array.from({ length: 4 }, () => 1 + Math.floor(random() * 254)).join('.')

/** Les k positions d'un élément (double hachage : h1 + i·h2 mod m). */
function hashed(word: string, m: number, k: number) {
  const a = h32(word, 1)
  const b = h32(word, 2) | 1
  return Array.from({ length: k }, (_, i) => ((a + Math.imul(i, b)) >>> 0) % m)
}

type Message = { tone: 'ok' | 'bad' | 'info'; text: ReactNode }

/**
 * Filtre de Bloom de m bits et k fonctions de hachage : insérer, tester, voir les faux positifs.
 * @param m taille initiale (16 à 64)
 * @param k nombre initial de fonctions de hachage
 * @param fixed positions imposées pour certaines adresses (pour reproduire un exemple)
 * @param scenario boutons de l'exemple : adresses à insérer, adresse à supprimer (ajoute aussi le bouton Supprimer), adresses à tester
 */
export function BloomFilter({ m: m0 = 32, k: k0 = 3, fixed, scenario }: {
  m?: number
  k?: number
  fixed?: Record<string, number[]>
  scenario?: { insert: string[]; remove?: string; test?: string[] }
}) {
  /** Positions imposées par `fixed` (pour reproduire un exemple), tant que m et k n'ont pas changé. */
  const positions = (w: string, m: number, k: number) => (fixed?.[w] && m === m0 && k === k0 ? fixed[w] : hashed(w, m, k))
  const [m, setM] = useState(m0)
  const [k, setK] = useState(k0)
  const [bits, setBits] = useState<number[]>(() => Array(m0).fill(0))
  const [words, setWords] = useState<string[]>([])
  const [word, setWord] = useState(scenario?.insert[0] ?? '198.51.100.4')
  const [marked, setMarked] = useState<number[]>([])
  const [zero, setZero] = useState(-1)
  const [tests, setTests] = useState({ total: 0, fp: 0 })
  const [msg, setMsg] = useState<Message | null>(null)

  const reset = (newM = m, newK = k) => {
    setM(newM)
    setK(newK)
    setBits(Array(newM).fill(0))
    setWords([])
    setMarked([])
    setZero(-1)
    setTests({ total: 0, fp: 0 })
    setMsg(null)
  }

  const insert = (list: string[]) => {
    const next = [...bits]
    let last: number[] = []
    for (const w of list) {
      last = positions(w, m, k)
      last.forEach((i) => (next[i] = 1))
    }
    setBits(next)
    setWords((ws) => [...new Set([...ws, ...list])])
    setMarked(list.length === 1 ? last : [])
    setZero(-1)
    return last
  }

  const add = (w: string) => {
    w = w.trim()
    if (!w) return
    const p = insert([w])
    setMsg({ tone: 'info', text: <>« {w} » → bits {p.join(', ')} mis à 1.</> })
  }

  /** Ce qu'il ne faut pas faire : remettre à 0 les bits de l'élément, y compris ceux qu'il partage. */
  const remove = (w: string) => {
    w = w.trim()
    if (!w) return
    const p = positions(w, m, k)
    const shared = p.filter((i) => words.some((o) => o !== w && positions(o, m, k).includes(i)))
    setBits((b) => b.map((x, i) => (p.includes(i) ? 0 : x)))
    setWords((ws) => ws.filter((o) => o !== w))
    setMarked(p)
    setZero(-1)
    setMsg({
      tone: shared.length ? 'bad' : 'info',
      text: shared.length
        ? <>« {w} » supprimé : bits {p.join(', ')} remis à 0. Mais le bit {shared.join(', ')} servait aussi à une autre adresse !</>
        : <>« {w} » supprimé : bits {p.join(', ')} remis à 0.</>,
    })
  }

  const test = (w: string) => {
    w = w.trim()
    if (!w) return
    const p = positions(w, m, k)
    const z = p.find((i) => !bits[i])
    setMarked(p)
    setZero(z ?? -1)
    const fp = z === undefined && !words.includes(w)
    setTests((t) => ({ total: t.total + 1, fp: t.fp + (fp ? 1 : 0) }))
    if (z !== undefined && words.includes(w))
      setMsg({ tone: 'bad', text: <>❌ <b>Faux négatif</b> : le bit {z} vaut 0, le filtre répond « absent »… alors que « {w} » est bien dans la liste.</> })
    else if (z !== undefined)
      setMsg({ tone: 'ok', text: <>✓ « {w} » est <b>absent, c'est certain</b> : le bit {z} vaut 0 (bits testés {p.join(', ')}).</> })
    else if (!fp)
      setMsg({ tone: 'ok', text: <>✓ « {w} » : <b>probablement présent</b>, et il a bien été inséré.</> })
    else
      setMsg({ tone: 'bad', text: <>❌ <b>Faux positif</b> : les bits {p.join(', ')} sont tous à 1, mais « {w} » n'a jamais été inséré.</> })
  }

  const ones = bits.reduce((s, b) => s + b, 0)
  const theory = Math.pow(1 - Math.exp((-k * words.length) / m), k)

  return (
    <Sim>
      <Controls>
        <label className="text-sm text-slate-500">
          m = <b className="text-slate-800">{m}</b> bits{' '}
          <input type="range" min={16} max={64} step={8} value={m} onChange={(e) => reset(+e.target.value, k)} className="align-middle accent-sky-600" />
        </label>
        <label className="text-sm text-slate-500">
          k = <b className="text-slate-800">{k}</b>{' '}
          <input type="range" min={1} max={6} value={k} onChange={(e) => reset(m, +e.target.value)} className="align-middle accent-sky-600" />
        </label>
      </Controls>
      <Controls>
        <input
          className={`${inputClass} w-40`}
          value={word}
          aria-label="Adresse IP"
          onChange={(e) => setWord(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add(word)}
        />
        <Button variant="primary" onClick={() => add(word)}>Insérer</Button>
        <Button onClick={() => test(word)}>Tester</Button>
        {scenario?.remove && <Button onClick={() => remove(word)}>Supprimer</Button>}
        <Button onClick={() => { insert(Array.from({ length: 10 }, () => randomIp())); setMsg({ tone: 'info', text: '10 IP aléatoires insérées. Testez maintenant des adresses jamais vues.' }) }}>
          +10 IP aléatoires
        </Button>
        <Button onClick={() => reset()}>Vider</Button>
      </Controls>
      {scenario && (
        <Controls>
          <span className="text-sm text-slate-500">Exemple :</span>
          <Button onClick={() => { insert(scenario.insert); setMsg({ tone: 'info', text: `${scenario.insert.join(' et ')} insérées.` }) }}>
            Insérer les {scenario.insert.length} IP malveillantes
          </Button>
          {scenario.remove && (
            <Button onClick={() => { setWord(scenario.remove!); remove(scenario.remove!) }}>Supprimer {scenario.remove}</Button>
          )}
          {(scenario.test ?? []).map((ip) => (
            <Button key={ip} onClick={() => { setWord(ip); test(ip) }}>Tester {ip}</Button>
          ))}
        </Controls>
      )}

      <div className="my-3 grid grid-cols-[repeat(auto-fill,minmax(34px,1fr))] gap-1">
        {bits.map((b, i) => (
          <div
            key={i}
            className={[
              'grid aspect-square place-items-center rounded font-mono text-xs transition-colors',
              b ? 'bg-bloom text-white' : 'border border-gray-200 bg-slate-100 text-slate-400',
              marked.includes(i) ? (i === zero ? 'outline-3 outline-red-700' : 'outline-3 outline-slate-800') : '',
            ].join(' ')}
          >
            {i}
          </div>
        ))}
      </div>

      {msg && <Note tone={msg.tone}>{msg.text}</Note>}

      <Stats
        items={[
          ['éléments insérés', words.length],
          ['bits à 1', `${nf((ones / m) * 100)} %`],
          ['p théorique (1−e^(−kn/m))^k', pct(theory, 1)],
          ['faux positifs observés', `${tests.fp} / ${tests.total}`],
        ]}
      />
      {fixed && m === m0 && k === k0 && (
        <p className="mb-2 text-xs text-slate-500">
          Positions fixées pour reproduire l'exemple de la diapo : {Object.entries(fixed).map(([w, p]) => `${w} → ${p.join(', ')}`).join(' · ')}. Les autres adresses sont hachées.
        </p>
      )}
      <div className="flex flex-wrap gap-1">
        {words.map((w) => (
          <span key={w} className="rounded-full border border-gray-200 bg-slate-50 px-2 text-sm">{w}</span>
        ))}
      </div>
    </Sim>
  )
}
