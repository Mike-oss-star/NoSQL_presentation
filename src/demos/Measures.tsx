import { useEffect, useRef, useState } from 'react'
import { hllCurve, last, meta, rows } from '../data/measures'
import { bytes, nf, pct, short } from '../lib/format'

/** Phrase d'origine des mesures, générée depuis results.json. */
export function MeasureSource() {
  return (
    <p>
      Valeurs <b>mesurées</b> par <code>demo/benchmark.py</code> sur Redis Stack {meta.redis_version}, graine {meta.seed}, le{' '}
      {meta.date}. Identifiants uniques de 21 caractères ; filtres dimensionnés pour p = {pct(meta.fp_rate, 0)} (Bloom en{' '}
      <code>NONSCALING</code>). Rien n'est extrapolé dans cette section.
    </p>
  )
}

const series = [
  { label: 'SET exact', key: 'set', color: 'bg-exact' },
  { label: 'Cuckoo', key: 'cf', color: 'bg-cuckoo' },
  { label: 'Bloom', key: 'bf', color: 'bg-bloom' },
  { label: 'HyperLogLog', key: 'hll', color: 'bg-hll' },
] as const

/** Mémoire de chaque structure, échelle logarithmique, avec choix du nombre d'identifiants. */
export function MemoryBars() {
  const [sel, setSel] = useState(rows.length - 1)
  const r = rows[sel]
  const lo = Math.log10(5e3)
  const hi = Math.log10(Math.max(...rows.map((x) => x.set)) * 30) // marge à droite pour l'étiquette de la plus longue barre
  return (
    <div data-zoom className="not-prose my-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Nombre d'identifiants">
        {rows.map((x, i) => (
          <button
            key={x.n}
            type="button"
            aria-pressed={i === sel}
            onClick={() => setSel(i)}
            className={`min-h-11 cursor-pointer rounded-lg border px-3 ${i === sel ? 'border-sky-600 bg-sky-600 text-white' : 'border-gray-300 bg-white hover:bg-sky-50'}`}
          >
            {short(x.n)}
          </button>
        ))}
      </div>
      {series.map((s) => {
        const w = Math.max(1, ((Math.log10(r[s.key]) - lo) / (hi - lo)) * 100)
        return (
          <div key={s.key} className="my-2 grid grid-cols-[7em_1fr] items-center gap-3">
            <span className="whitespace-nowrap">{s.label}</span>
            <div className="relative h-7">
              <div className={`h-full rounded-r ${s.color}`} style={{ width: `${w}%` }} />
              <span className="absolute top-1/2 -translate-y-1/2 pl-2 whitespace-nowrap" style={{ left: `${w}%` }}>
                {bytes(r[s.key])}
              </span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

/** Erreur relative de PFCOUNT selon n, avec la bande ±1 et ±2 erreurs-types. */
export function HllErrorChart() {
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 700, h: 300 })
  useEffect(() => {
    const observer = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }))
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [])
  const { w: W, h: H } = size
  const hidden = W < 120 || H < 120
  const narrow = W < 520
  const L = narrow ? 40 : 56
  const T = 14
  const pw = W - L - 12
  const ph = H - T - 36
  const xmax = hllCurve[hllCurve.length - 1][0]
  const ym = 2.2
  const X = (n: number) => L + (n / xmax) * pw
  const Y = (e: number) => T + ((ym - e) / (2 * ym)) * ph
  const ticks = []
  for (let n = 0; n <= xmax; n += narrow ? 2.5e6 : 1e6) ticks.push(n)
  return (
    <div data-zoom ref={ref} className="not-prose relative my-4 h-72">
      <svg className="absolute inset-0 h-full w-full" role="img" aria-label="Erreur relative de PFCOUNT mesurée selon le nombre d'identifiants">
        {!hidden && (<>
        <rect x={L} y={Y(0.81)} width={pw} height={Y(-0.81) - Y(0.81)} className="fill-hll/15" />
        {[1.63, -1.63].map((y) => (
          <line key={y} x1={L} x2={L + pw} y1={Y(y)} y2={Y(y)} className="stroke-hll/60" strokeDasharray="4 4" />
        ))}
        {[-2, -1, 0, 1, 2].map((y) => (
          <g key={y}>
            <line x1={L} x2={L + pw} y1={Y(y)} y2={Y(y)} className="stroke-slate-200" />
            <text x={L - 6} y={Y(y) + 4} textAnchor="end" fontSize={12} className="fill-slate-500">{`${y > 0 ? '+' : ''}${y} %`}</text>
          </g>
        ))}
        {ticks.map((n) => (
          <text key={n} x={X(n)} y={T + ph + 20} textAnchor="middle" fontSize={12} className="fill-slate-500">
            {nf(n / 1e6, n % 1e6 ? 1 : 0)} M
          </text>
        ))}
        <polyline fill="none" strokeWidth={1.5} className="stroke-hll" points={hllCurve.map(([n, e]) => `${X(n)},${Y(e)}`).join(' ')} />
        {hllCurve.map(([n, e]) => (
          <circle key={n} cx={X(n)} cy={Y(e)} r={2.6} className="fill-hll">
            <title>{`${nf(n)} : ${nf(e, 3)} %`}</title>
          </circle>
        ))}
        </>)}
      </svg>
    </div>
  )
}

/** Toutes les mesures, une ligne par taille de jeu de données. */
export function ResultsTable() {
  const head = ['n', 'SET', 'o/élém.', 'HLL', 'erreur HLL', 'Bloom', 'FP Bloom', 'FN', 'Cuckoo', 'FP Cuckoo']
  return (
    <div data-zoom className="not-prose my-4 overflow-x-auto">
      <table className="w-full text-sm tabular-nums">
        <thead>
          <tr>{head.map((h) => <th key={h} className="px-2 py-1 text-right font-medium whitespace-nowrap text-cyan-700 [.deck-content_&]:text-(--m-light)">{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.n} className="text-right whitespace-nowrap even:bg-slate-50">
              <td className="px-2 py-1">{nf(r.n)}</td>
              <td className="px-2">{bytes(r.set)}</td>
              <td className="px-2">{nf(r.bpe, 1)}</td>
              <td className="px-2">{bytes(r.hll)}</td>
              <td className="px-2">{nf(r.hllErr, 2)} %</td>
              <td className="px-2">{bytes(r.bf)}</td>
              <td className="px-2">{pct(r.bfFp, 3)}</td>
              <td className="px-2">{r.bfFn}</td>
              <td className="px-2">{bytes(r.cf)}</td>
              <td className="px-2">{pct(r.cfFp, 2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-sm text-slate-500">
        Temps d'insertion à {nf(last.n)} : SET {nf(last.tSet, 2)} s · HLL {nf(last.tHll, 2)} s · Bloom {nf(last.tBf, 2)} s · Cuckoo{' '}
        {nf(last.tCf, 2)} s.
      </p>
    </div>
  )
}

/** Taux de faux positifs du Bloom : cible configurée et valeur observée, pour chaque taille. */
export function BloomFpChart() {
  const max = 1.2
  return (
    <div data-zoom className="not-prose my-4">
      {rows.map((r) => (
        <div key={r.n} className="my-1 grid grid-cols-[4rem_1fr_5.5rem] items-center gap-3">
          <span className="text-right">{short(r.n)}</span>
          <div className="relative h-6 rounded bg-slate-100">
            <div className="absolute inset-y-0 left-0 rounded bg-bloom" style={{ width: `${((r.bfFp * 100) / max) * 100}%` }} />
            <div className="absolute inset-y-[-4px] w-0.5 bg-slate-800" style={{ left: `${(1 / max) * 100}%` }} title="cible 1 %" />
          </div>
          <span className="tabular-nums">{pct(r.bfFp, 3)}</span>
        </div>
      ))}
      <p className="mt-1 text-sm text-slate-500">Barre : faux positifs observés sur 1 million d'identifiants absents ; trait noir : cible configurée (1 %).</p>
    </div>
  )
}
