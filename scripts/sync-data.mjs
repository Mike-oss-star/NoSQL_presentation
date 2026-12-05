// Recopie les mesures du banc d'essai (../demo/results) dans src/data.
// À lancer après `python benchmark.py` : npm run data
import { copyFileSync } from 'node:fs'
for (const f of ['results.json', 'hll_curve.csv']) {
  copyFileSync(new URL(`../../demo/results/${f}`, import.meta.url), new URL(`../src/data/${f}`, import.meta.url))
  console.log('copié :', f)
}
