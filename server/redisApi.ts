/**
 * Pont entre la page et le Redis local (redis-proba, port 6390), pour `npm run dev` et `npm run preview`.
 *   POST /api/redis  { lines: string[] }  → exécute chaque commande, renvoie la sortie façon redis-cli
 *   GET  /api/redis/ping                  → { ok, version }
 *   POST /api/bench  { n: number }        → mini banc d'essai SET / HyperLogLog / Bloom, mesuré maintenant
 * Adresse : variable d'environnement REDIS_URL, sinon redis://localhost:6390.
 */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { createClient } from 'redis'
import type { Plugin } from 'vite'

const url = process.env.REDIS_URL ?? 'redis://localhost:6390'
type Client = { isReady: boolean; sendCommand: (args: string[]) => Promise<unknown> }
let client: Client | null = null

async function redis(): Promise<Client> {
  if (client?.isReady) return client
  // RESP2 : mêmes réponses que redis-cli
  const c = createClient({ url, RESP: 2, socket: { connectTimeout: 1500, reconnectStrategy: false } })
  c.on('error', () => {})
  await c.connect()
  client = c as unknown as Client
  return client
}

type Reply = null | number | string | Buffer | Reply[] | { [key: string]: Reply }

/** Affichage identique à redis-cli. */
function format(reply: Reply, indent = ''): string {
  if (reply === null || reply === undefined) return '(nil)'
  if (typeof reply === 'number' || typeof reply === 'bigint') return `(integer) ${reply}`
  if (Buffer.isBuffer(reply)) reply = reply.toString()
  if (typeof reply === 'string') return ['OK', 'PONG', 'QUEUED'].includes(reply) ? reply : JSON.stringify(reply)
  const items = Array.isArray(reply) ? reply : Object.entries(reply).flat()
  if (items.length === 0) return '(empty array)'
  const width = String(items.length).length
  return items
    .map((item, i) => {
      const n = `${String(i + 1).padStart(width)}) `
      const body = format(item as Reply, indent + ' '.repeat(n.length))
      return (i === 0 ? '' : indent) + n + body
    })
    .join('\n')
}

/** « SET "a b" c » → ['SET', 'a b', 'c'] ; ignore ce qui suit un # précédé d'un espace. */
export function parse(line: string): string[] {
  const clean = line.replace(/(^|\s)#.*$/, '').trim()
  const args: string[] = []
  for (const m of clean.matchAll(/"((?:[^"\\]|\\.)*)"|'([^']*)'|(\S+)/g)) args.push(m[1] !== undefined ? m[1].replace(/\\(.)/g, '$1') : (m[2] ?? m[3]))
  return args
}

function body(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    let data = ''
    req.on('data', (c) => (data += c))
    req.on('end', () => {
      try {
        resolve(JSON.parse(data || '{}'))
      } catch {
        resolve({})
      }
    })
  })
}

function send(res: ServerResponse, status: number, value: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(value))
}

const unreachable = `Redis injoignable sur ${url}. Lancez : docker run -d --name redis-proba -p 6390:6379 redis/redis-stack-server:latest (ou docker start redis-proba)`

/* ---------------- mini banc d'essai ---------------- */

/** Identifiants reproductibles « user:<16 hex> » (xorshift32, graine fixe). */
function ids(n: number, prefix: string, seed: number) {
  let s = seed >>> 0 || 1
  const next = () => {
    s ^= s << 13
    s >>>= 0
    s ^= s >>> 17
    s ^= s << 5
    return (s >>>= 0)
  }
  return Array.from({ length: n }, () => `${prefix}:${next().toString(16).padStart(8, '0')}${next().toString(16).padStart(8, '0')}`)
}

async function batched(list: string[], size: number, run: (chunk: string[]) => Promise<unknown>) {
  const out: unknown[] = []
  for (let i = 0; i < list.length; i += size * 20) {
    const group = []
    for (let j = i; j < Math.min(i + size * 20, list.length); j += size) group.push(run(list.slice(j, j + size)))
    out.push(...(await Promise.all(group)))
  }
  return out
}

async function bench(n: number) {
  const c = await redis()
  const K = { set: 'demo:live:set', hll: 'demo:live:hll', bf: 'demo:live:bf' }
  await c.sendCommand(['DEL', K.set, K.hll, K.bf])
  const data = ids(n, 'user', 42)
  const absent = ids(100_000, 'ghost', 43)
  const time = async (f: () => Promise<unknown>) => {
    const t = performance.now()
    await f()
    return (performance.now() - t) / 1000
  }
  const tSet = await time(() => batched(data, 1000, (b) => c.sendCommand(['SADD', K.set, ...b])))
  const tHll = await time(() => batched(data, 1000, (b) => c.sendCommand(['PFADD', K.hll, ...b])))
  await c.sendCommand(['BF.RESERVE', K.bf, '0.01', String(n), 'NONSCALING'])
  const tBf = await time(() => batched(data, 1000, (b) => c.sendCommand(['BF.MADD', K.bf, ...b])))
  const mem = async (k: string) => Number(await c.sendCommand(['MEMORY', 'USAGE', k, 'SAMPLES', '0']))
  const card = Number(await c.sendCommand(['SCARD', K.set]))
  const estimate = Number(await c.sendCommand(['PFCOUNT', K.hll]))
  const fpReplies = (await batched(absent, 1000, (b) => c.sendCommand(['BF.MEXISTS', K.bf, ...b]))) as number[][]
  const fp = fpReplies.flat().filter((x) => Number(x) === 1).length
  const fnReplies = (await batched(data.slice(0, 20_000), 1000, (b) => c.sendCommand(['BF.MEXISTS', K.bf, ...b]))) as number[][]
  const fn = fnReplies.flat().filter((x) => Number(x) === 0).length
  const result = {
    n,
    version: await version(),
    set: { bytes: await mem(K.set), time: tSet, card },
    hll: { bytes: await mem(K.hll), time: tHll, estimate, error: (Math.abs(estimate - n) / n) * 100 },
    bf: { bytes: await mem(K.bf), time: tBf, fp, queries: absent.length, fn, fnChecked: Math.min(n, 20_000) },
  }
  await c.sendCommand(['DEL', K.set, K.hll, K.bf])
  return result
}

async function version() {
  const info = String(await (await redis()).sendCommand(['INFO', 'server']))
  return /redis_version:(\S+)/.exec(info)?.[1] ?? '?'
}

/* ---------------- routes ---------------- */

async function handle(req: IncomingMessage, res: ServerResponse, next: () => void) {
  const path = req.url?.split('?')[0]
  try {
    if (path === '/api/redis/ping') return send(res, 200, { ok: true, version: await version(), url })
    if (path === '/api/redis' && req.method === 'POST') {
      const { lines } = (await body(req)) as { lines?: string[] }
      const c = await redis()
      const out: { command: string; output: string; error?: boolean }[] = []
      for (const line of lines ?? []) {
        const args = parse(line)
        if (args.length === 0) continue
        try {
          out.push({ command: args.join(' '), output: format((await c.sendCommand(args)) as Reply) })
        } catch (e) {
          out.push({ command: args.join(' '), output: `(error) ${(e as Error).message}`, error: true })
        }
      }
      return send(res, 200, { ok: true, out })
    }
    if (path === '/api/bench' && req.method === 'POST') {
      const { n } = (await body(req)) as { n?: number }
      const size = Math.min(Math.max(Math.floor(Number(n) || 100_000), 1000), 2_000_000)
      return send(res, 200, { ok: true, result: await bench(size) })
    }
  } catch (e) {
    client = null
    return send(res, 200, { ok: false, error: `${unreachable}\n(${(e as Error).message})` })
  }
  next()
}

/** Plugin Vite : ajoute les routes /api au serveur de développement et à `vite preview`. */
export function redisApi(): Plugin {
  return {
    name: 'redis-api',
    configureServer(server) {
      server.middlewares.use((req, res, next) => void handle(req, res, next))
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => void handle(req, res, next))
    },
  }
}
