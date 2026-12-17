import { useState, type ReactNode } from 'react'
import { Button, Controls, inputClass, Note, Sim } from '../components/ui'
import { h32, makeRandom } from '../lib/hash'

const BUCKETS = 8 // puissance de 2 : le XOR reste dans le tableau
const SLOTS = 2
const MAX_KICKS = 20
const random = makeRandom(42)

type Entry = { name: string; fp: number }
type Table = Entry[][]

const fingerprint = (x: string) => h32(x, 7) & 0xff || 1
const index1 = (x: string) => h32(x, 5) & (BUCKETS - 1)
/** i₂ = i₁ ⊕ h(f) : l'empreinte suffit pour retrouver l'autre seau. */
const alt = (i: number, fp: number) => i ^ (h32(String(fp), 11) & (BUCKETS - 1))
const hex = (fp: number) => fp.toString(16).padStart(2, '0')
const empty = (): Table => Array.from({ length: BUCKETS }, () => [])

type Message = { tone: 'ok' | 'bad' | 'info'; text: ReactNode }

/** Cuckoo filter de 8 seaux × 2 emplacements : insertion avec expulsions, test, suppression. */
export function CuckooFilter() {
  const [table, setTable] = useState<Table>(empty)
  const [names, setNames] = useState<string[]>([])
  const [word, setWord] = useState('s-42')
  const [focus, setFocus] = useState<[number, number] | null>(null)
  const [log, setLog] = useState<ReactNode[]>([])
  const [msg, setMsg] = useState<Message | null>(null)

  /** Insère x dans une copie de t ; renvoie la nouvelle table ou null si elle est pleine. */
  function tryInsert(t: Table, x: string, lines: ReactNode[]): Table | null {
    const fp = fingerprint(x)
    const i1 = index1(x)
    const i2 = alt(i1, fp)
    const next = t.map((b) => [...b])
    lines.push(<>« {x} » : empreinte {hex(fp)}, seaux {i1} et {i2}</>)
    for (const i of [i1, i2])
      if (next[i].length < SLOTS) {
        next[i].push({ name: x, fp })
        lines.push(<>rangé dans le seau {i}</>)
        return next
      }
    let current: Entry = { name: x, fp }
    let i = random() < 0.5 ? i1 : i2
    for (let kick = 1; kick <= MAX_KICKS; kick++) {
      const j = Math.floor(random() * SLOTS)
      const out = next[i][j]
      next[i][j] = current
      lines.push(<>déplacement {kick} : « {current.name} » expulse « {out.name} » du seau {i}</>)
      current = out
      i = alt(i, current.fp)
      if (next[i].length < SLOTS) {
        next[i].push(current)
        lines.push(<>« {current.name} » se range dans son autre seau, {i}</>)
        return next
      }
    }
    lines.push(<>échec après {MAX_KICKS} déplacements : insertion annulée</>)
    return null
  }

  const insert = (list: string[]) => {
    let t = table
    const lines: ReactNode[] = []
    const added: string[] = []
    let failed = false
    for (const x of list) {
      const next = tryInsert(t, x, lines)
      if (next) {
        t = next
        added.push(x)
      } else failed = true
    }
    const x = list[list.length - 1]
    setTable(t)
    setNames((n) => [...new Set([...n, ...added])])
    setFocus([index1(x), alt(index1(x), fingerprint(x))])
    setLog(lines)
    const kicks = lines.filter((_, i) => i > 0).length - 1
    setMsg(
      failed
        ? { tone: 'bad', text: <>❌ <b>Insertion refusée</b> : table trop pleine. Redis répondrait par une erreur ou ajouterait un sous-filtre.</> }
        : { tone: 'ok', text: list.length > 1 ? `✓ ${added.length} éléments insérés.` : kicks > 0 ? `✓ Inséré après ${kicks} déplacement${kicks > 1 ? 's' : ''}.` : '✓ Inséré sans déplacement.' },
    )
  }

  const find = (x: string) => {
    const fp = fingerprint(x)
    const i1 = index1(x)
    const i2 = alt(i1, fp)
    setFocus([i1, i2])
    return { fp, i1, i2, at: [i1, i2].find((i) => table[i].some((e) => e.fp === fp)) }
  }

  const test = (x: string) => {
    x = x.trim()
    if (!x) return
    const r = find(x)
    if (r.at === undefined)
      setMsg({ tone: 'ok', text: <>✓ « {x} » est <b>absent, c'est certain</b> : l'empreinte {hex(r.fp)} n'est ni dans le seau {r.i1} ni dans le {r.i2}.</> })
    else if (names.includes(x)) setMsg({ tone: 'ok', text: <>✓ <b>Probablement présent</b> : empreinte {hex(r.fp)} trouvée dans le seau {r.at}.</> })
    else setMsg({ tone: 'bad', text: <>❌ <b>Faux positif</b> : une autre clé a la même empreinte {hex(r.fp)} dans le seau {r.at}.</> })
  }

  const remove = (x: string) => {
    x = x.trim()
    if (!x) return
    const r = find(x)
    if (r.at === undefined) return setMsg({ tone: 'bad', text: <>❌ Rien à supprimer : empreinte {hex(r.fp)} absente des seaux {r.i1} et {r.i2}.</> })
    const next = table.map((b) => [...b])
    const j = next[r.at].findIndex((e) => e.fp === r.fp)
    const gone = next[r.at][j].name
    next[r.at].splice(j, 1)
    setTable(next)
    setNames((n) => n.filter((y) => y !== gone))
    setMsg(
      gone === x
        ? { tone: 'ok', text: <>✓ Empreinte {hex(r.fp)} retirée du seau {r.at}. Un nouveau test répondra « absent ».</> }
        : { tone: 'bad', text: <>❌ L'empreinte {hex(r.fp)} retirée appartenait à « {gone} » : supprimer un élément jamais inséré crée un faux négatif.</> },
    )
  }

  const filled = table.reduce((s, b) => s + b.length, 0)

  return (
    <Sim>
      <Controls>
        <input className={`${inputClass} w-40`} value={word} aria-label="Élément" onChange={(e) => setWord(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && word.trim() && insert([word.trim()])} />
        <Button variant="primary" onClick={() => word.trim() && insert([word.trim()])}>Insérer</Button>
        <Button onClick={() => test(word)}>Tester</Button>
        <Button onClick={() => remove(word)}>Supprimer</Button>
        <Button onClick={() => insert(Array.from({ length: 4 }, () => `s-${Math.floor(random() * 1000)}`))}>+4 sessions</Button>
        <Button onClick={() => { setTable(empty()); setNames([]); setLog([]); setMsg(null); setFocus(null) }}>Vider</Button>
      </Controls>
      <div className="my-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {table.map((bucket, i) => (
          <div
            key={i}
            className={[
              'rounded-lg border border-gray-200 bg-slate-50 p-1.5',
              focus?.[0] === i ? 'outline-3 outline-cuckoo' : focus?.[1] === i ? 'outline-3 outline-dashed outline-cuckoo' : '',
            ].join(' ')}
          >
            <small className="text-xs text-slate-500">seau {i}</small>
            {Array.from({ length: SLOTS }, (_, s) => (
              <div key={s} className={`mt-1 flex min-h-9 items-center justify-center gap-1.5 rounded text-sm ${bucket[s] ? 'bg-cuckoo text-white' : 'border border-dashed border-gray-300'}`}>
                {bucket[s] && (
                  <>
                    {bucket[s].name} <span className="font-mono opacity-80">{hex(bucket[s].fp)}</span>
                  </>
                )}
              </div>
            ))}
          </div>
        ))}
      </div>
      <p className="text-xs text-slate-500">
        Contour plein : seau i₁ ; pointillé : seau i₂ du dernier élément manipulé. Remplissage :{' '}
        <b className="font-medium text-slate-800">{filled} / {BUCKETS * SLOTS} cases ({Math.round((filled / (BUCKETS * SLOTS)) * 100)} %)</b>
      </p>
      {msg && <Note tone={msg.tone}>{msg.text}</Note>}
      {log.length > 0 && (
        <ol className="max-h-40 list-decimal overflow-auto pl-6 text-sm text-slate-500 [.reveal_&]:max-h-24">
          {log.map((l, i) => <li key={i}>{l}</li>)}
        </ol>
      )}
    </Sim>
  )
}
