import mdx from '@mdx-js/rollup'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import remarkDirective from 'remark-directive'
import remarkGfm from 'remark-gfm'
import { defineConfig } from 'vite'
import { redisApi } from './server/redisApi'
import { remarkDeck } from './src/lib/remarkDeck'
import { remarkEnvironments } from './src/lib/remarkEnvironments'

export default defineConfig({
  base: './',
  plugins: [
    // :::::deck devient une présentation ; :::definition, :::remark… des encadrés, comme dans learning
    { enforce: 'pre', ...mdx({ remarkPlugins: [remarkGfm, remarkDirective, remarkDeck, remarkEnvironments] }) },
    react({ include: /\.(jsx|tsx|mdx)$/ }),
    tailwindcss(),
    // /api/redis et /api/bench : la page parle au Redis local (docker redis-proba)
    redisApi(),
  ],
  server: { port: 3000 },
})
