import { Children, isValidElement, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'

/** Le texte d'un bloc de code MDX (```python … ```) passé en enfant. */
function source(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  return Children.toArray(node)
    .map((c) => (isValidElement<{ children?: ReactNode }>(c) ? source(c.props.children) : source(c as ReactNode)))
    .join('')
}

/** Éditeur minimal : Tab insère 4 espaces, Ctrl+Entrée exécute. */
function Editor(props: { value: string; onChange: (v: string) => void; onRun: () => void; label: string }) {
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault()
      props.onRun()
    } else if (e.key === 'Tab') {
      e.preventDefault()
      const t = e.currentTarget
      const { selectionStart: s, selectionEnd: end } = t
      props.onChange(props.value.slice(0, s) + '    ' + props.value.slice(end))
      requestAnimationFrame(() => (t.selectionStart = t.selectionEnd = s + 4))
    }
  }
  return (
    <textarea
      aria-label={props.label}
      spellCheck={false}
      value={props.value}
      onChange={(e) => props.onChange(e.target.value)}
      onKeyDown={onKeyDown}
      rows={Math.min(props.value.split('\n').length, 40)}
      className="block w-full resize-y rounded-t-lg bg-slate-900 p-3 font-mono text-[14px] leading-relaxed text-slate-100 focus-visible:outline-2 focus-visible:outline-sky-500"
    />
  )
}

function Toolbar(props: { children: ReactNode; label: string; status?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-b-lg border border-t-0 border-gray-200 bg-white px-3 py-2">
      <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-500">{props.label}</span>
      {props.children}
      <span className="ml-auto text-xs text-slate-500">{props.status}</span>
    </div>
  )
}

const runClass = 'min-h-9 text-sm cursor-pointer rounded-lg bg-green-800 px-3 py-1 font-bold text-green-100 hover:bg-green-700 disabled:cursor-wait disabled:bg-gray-200 disabled:text-gray-500'
const ghostClass = 'min-h-9 cursor-pointer rounded-lg px-3 py-1 text-sm text-gray-500 hover:bg-gray-50'

/* ------------------------------------------------------------------ */
/* Python dans le navigateur (Pyodide, copié dans public/pyodide)      */
/* ------------------------------------------------------------------ */

type Py = {
  runPythonAsync: (code: string, options?: { globals?: unknown }) => Promise<unknown>
  setStdout: (o: { batched: (s: string) => void }) => void
  setStderr: (o: { batched: (s: string) => void }) => void
  toPy: (o: unknown) => unknown
  version: string
}
let python: Promise<Py> | null = null

/** Charge Python une seule fois (≈ 10 Mo, depuis le site lui-même : fonctionne hors ligne). */
export function loadPython() {
  python ??= (async () => {
    const base = new URL('pyodide/', document.baseURI).href
    const mod = await import(/* @vite-ignore */ `${base}pyodide.mjs`)
    return (await mod.loadPyodide({ indexURL: base })) as Py
  })()
  python.catch(() => (python = null))
  return python
}

/**
 * Zone de code Python modifiable et exécutable.
 * En MDX : <Python> puis un bloc ```python … ``` puis </Python>.
 */
export function Python({ children, title }: { children: ReactNode; title?: string }) {
  const initial = source(children).replace(/\n$/, '')
  const [code, setCode] = useState(initial)
  const [out, setOut] = useState<{ text: string; error?: boolean } | null>(null)
  const [state, setState] = useState<'idle' | 'loading' | 'running'>('idle')
  const [took, setTook] = useState<number | null>(null)

  const run = async () => {
    setState('loading')
    setOut(null)
    let py: Py
    try {
      py = await loadPython()
    } catch (e) {
      setState('idle')
      setOut({ text: `Impossible de charger Python : ${(e as Error).message}`, error: true })
      return
    }
    setState('running')
    const lines: string[] = []
    py.setStdout({ batched: (s) => lines.push(s) })
    py.setStderr({ batched: (s) => lines.push(s) })
    const t = performance.now()
    // laisse le navigateur afficher « Exécution… » avant de bloquer
    await new Promise((r) => setTimeout(r, 30))
    try {
      await py.runPythonAsync(code, { globals: py.toPy({}) })
      setOut({ text: lines.join('\n') || '(aucune sortie)' })
    } catch (e) {
      const msg = (e as Error).message
      setOut({ text: [...lines, msg.slice(msg.lastIndexOf('File "<exec>"') >= 0 ? msg.lastIndexOf('File "<exec>"') : 0)].join('\n'), error: true })
    }
    setTook((performance.now() - t) / 1000)
    setState('idle')
  }

  return (
    <div data-zoom className="code-zone not-prose my-4">
      {title && <p className="mb-1 text-sm font-medium text-slate-600">{title}</p>}
      <div className="code-grid">
      <div>
      <Editor value={code} onChange={setCode} onRun={run} label="Code Python" />
      <Toolbar label="Python · Pyodide" status={took !== null && state === 'idle' ? `exécuté en ${took.toFixed(2).replace('.', ',')} s` : 'Ctrl+Entrée pour exécuter'}>
        <button type="button" className={runClass} disabled={state !== 'idle'} onClick={run}>
          {state === 'loading' ? 'Chargement de Python…' : state === 'running' ? 'Exécution…' : '▶ Exécuter'}
        </button>
        {code !== initial && (
          <button type="button" className={ghostClass} onClick={() => setCode(initial)}>
            Code d'origine
          </button>
        )}
      </Toolbar>
      </div>
      {out ? (
        <pre className={`code-out mt-2 max-h-80 overflow-auto rounded-lg border p-3 font-mono text-[14px] whitespace-pre-wrap ${out.error ? 'border-red-200 bg-red-50 text-red-900' : 'border-gray-200 bg-white text-slate-800'}`}>
          {out.text}
        </pre>
      ) : (
        // dans une diapo seulement : réserve la place de la sortie, rien ne bouge à l'exécution
        <div className="code-out code-out-empty mt-2 items-center justify-center rounded-lg border border-dashed border-gray-300 p-3 text-sm text-slate-400">
          {state === 'idle' ? 'La sortie s’affichera ici.' : 'Exécution…'}
        </div>
      )}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Console Redis (vrai Redis, via /api/redis du serveur de dev)        */
/* ------------------------------------------------------------------ */

type Entry = { command: string; output: string; error?: boolean }

async function callRedis(lines: string[]): Promise<{ ok: boolean; out?: Entry[]; error?: string }> {
  try {
    const res = await fetch('api/redis', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lines }) })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return await res.json()
  } catch {
    return { ok: false, error: 'Pas de serveur Redis derrière cette page : lancez-la avec « npm run dev » (ou « npm run preview ») et démarrez le conteneur redis-proba.' }
  }
}

/**
 * Commandes envoyées au vrai Redis local, réponses affichées comme dans redis-cli.
 * En MDX : <RedisConsole> puis un bloc ```redis … ``` puis </RedisConsole>.
 */
export function RedisConsole({ children, title }: { children?: ReactNode; title?: string }) {
  const initial = source(children).replace(/\n$/, '')
  const [script, setScript] = useState(initial)
  const [log, setLog] = useState<Entry[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [line, setLine] = useState('')
  const [history, setHistory] = useState<string[]>([])
  const [, setCursor] = useState(-1)
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' })
  }, [log])

  const run = async (lines: string[]) => {
    setBusy(true)
    const r = await callRedis(lines)
    setBusy(false)
    if (!r.ok) return setError(r.error ?? 'Erreur')
    setError(null)
    setLog((l) => [...l, ...(r.out ?? [])].slice(-200))
  }

  const onPrompt = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && line.trim()) {
      setHistory((h) => [...h, line])
      setCursor(-1)
      run([line])
      setLine('')
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      setCursor((c) => {
        const n = e.key === 'ArrowUp' ? (c === -1 ? history.length - 1 : Math.max(0, c - 1)) : c === -1 ? -1 : c + 1 >= history.length ? -1 : c + 1
        setLine(n === -1 ? '' : history[n])
        return n
      })
    }
  }

  return (
    <div data-zoom className="code-zone not-prose my-4">
      {title && <p className="mb-1 text-sm font-medium text-slate-600">{title}</p>}
      <div className="code-grid">
      <div>
      {initial && <Editor value={script} onChange={setScript} onRun={() => run(script.split('\n'))} label="Commandes Redis" />}
      <Toolbar label="Redis · en direct" status="Ctrl+Entrée pour exécuter">
        {initial && (
          <button type="button" className={runClass} disabled={busy} onClick={() => run(script.split('\n'))}>
            {busy ? 'Envoi…' : '▶ Exécuter tout'}
          </button>
        )}
        {log.length > 0 && (
          <button type="button" className={ghostClass} onClick={() => setLog([])}>
            Effacer la sortie
          </button>
        )}
      </Toolbar>
      </div>
      <div className="code-out mt-2 h-60 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[14px] text-slate-200">
        {log.map((e, i) => (
          <div key={i} className="mb-1">
            <div className="text-sky-300">redis&gt; {e.command}</div>
            <pre className={`whitespace-pre-wrap ${e.error ? 'text-red-300' : 'text-slate-100 text-xl'}`}>{e.output}</pre>
          </div>
        ))}
        {error && <p className="text-amber-300">{error}</p>}
        <div ref={end} className="flex items-center gap-2">
          <span className="text-sky-300">redis&gt;</span>
          <input
            value={line}
            onChange={(e) => setLine(e.target.value)}
            onKeyDown={onPrompt}
            aria-label="Commande Redis"
            placeholder="tapez une commande puis Entrée"
            className="flex-1 bg-transparent text-slate-100 placeholder:text-slate-600 focus:outline-none"
          />
        </div>
      </div>
      </div>
    </div>
  )
}

/** Pastille d'état de la connexion Redis. */
export function RedisStatus() {
  const [state, setState] = useState<{ ok: boolean; text: string } | null>(null)
  const check = async () => {
    try {
      const r = await (await fetch('api/redis/ping')).json()
      setState(r.ok ? { ok: true, text: `Redis ${r.version} connecté (${r.url})` } : { ok: false, text: r.error })
    } catch {
      setState({ ok: false, text: 'Pas de serveur Redis derrière cette page : lancez-la avec « npm run dev ».' })
    }
  }
  useEffect(() => {
    check()
  }, [])
  if (!state) return null
  return (
    <p className={`not-prose my-2 flex flex-wrap items-center gap-2 rounded border-l-4 px-3 py-2 text-sm ${state.ok ? 'border-l-green-900 bg-green-50 text-green-900' : 'border-l-red-900 bg-red-50 text-red-900'}`}>
      <span>{state.ok ? '● ' : '○ '}{state.text}</span>
      {!state.ok && (
        <button type="button" onClick={check} className="cursor-pointer rounded px-2 underline">
          Réessayer
        </button>
      )}
    </p>
  )
}
