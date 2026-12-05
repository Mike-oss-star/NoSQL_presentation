// Copie Python (Pyodide) dans public/pyodide : les zones de code fonctionnent sans Internet.
import { cpSync, existsSync, mkdirSync } from 'node:fs'
const from = new URL('../node_modules/pyodide/', import.meta.url)
const to = new URL('../public/pyodide/', import.meta.url)
mkdirSync(to, { recursive: true })
for (const f of ['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json']) {
  if (!existsSync(new URL(f, to))) cpSync(new URL(f, from), new URL(f, to))
}
console.log('Pyodide prêt dans public/pyodide')
