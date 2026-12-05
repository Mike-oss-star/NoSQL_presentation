/**
 * Mesures réelles du banc d'essai (demo/benchmark.py, Redis Stack).
 * Pour les mettre à jour : relancer le benchmark, puis `npm run data`.
 */
import curveCsv from './hll_curve.csv?raw'
import results from './results.json'

type Raw = (typeof results.results)[number]

export type Row = {
  n: number
  set: number
  bpe: number
  hll: number
  hllErr: number
  hllEst: number
  bf: number
  bfFp: number
  bfFn: number
  cf: number
  cfFp: number
  tSet: number
  tHll: number
  tBf: number
  tCf: number
}

export const meta = results.meta

export const rows: Row[] = results.results.map((r: Raw) => ({
  n: r.n,
  set: r.set_mem_bytes,
  bpe: r.set_bytes_per_elem,
  hll: r.hll_mem_bytes,
  hllErr: r.hll_rel_err_pct,
  hllEst: r.hll_estimate,
  bf: r.bf_mem_bytes,
  bfFp: r.bf_fp_rate_obs,
  bfFn: r.bf_false_negatives,
  cf: r.cf_mem_bytes,
  cfFp: r.cf_fp_rate_obs,
  tSet: r.set_time_s,
  tHll: r.hll_time_s,
  tBf: r.bf_time_s,
  tCf: r.cf_time_s,
}))

/** La plus grande série (5 M identifiants). */
export const last = rows[rows.length - 1]

/** Erreur relative (%) de PFCOUNT mesurée à chaque palier : [n, erreur]. */
export const hllCurve: [number, number][] = curveCsv
  .trim()
  .split(/\r?\n/)
  .slice(1)
  .map((line) => {
    const [n, , err] = line.split(',')
    return [Number(n), Number(err)]
  })

export const minBpe = Math.min(...rows.map((r) => r.bpe))
export const maxBpe = Math.max(...rows.map((r) => r.bpe))
