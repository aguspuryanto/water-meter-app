import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

/**
 * Injects the list of built files and a build id into dist/sw.js, so the
 * service worker precaches the whole app shell (including lazy-loaded pages).
 */
function pwaPrecache(): Plugin {
  let outDir = 'dist'
  let publicDir = 'public'
  let bundled: string[] = []

  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const p = join(dir, name)
      return statSync(p).isDirectory() ? walk(p) : [p]
    })

  return {
    name: 'pwa-precache',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
      publicDir = config.publicDir
    },
    generateBundle(_, bundle) {
      bundled = Object.keys(bundle).filter((f) => !f.endsWith('.map'))
    },
    closeBundle() {
      const swPath = join(outDir, 'sw.js')
      if (!existsSync(swPath)) return
      const publicFiles = existsSync(publicDir) ? walk(publicDir).map((p) => relative(publicDir, p)) : []
      const urls = [...new Set([...bundled, ...publicFiles])]
        .map((f) => '/' + f.replace(/\\/g, '/'))
        .filter((u) => u !== '/sw.js')
        .sort()
      const buildId = createHash('sha256').update(readFileSync(join(outDir, 'index.html'))).update(urls.join()).digest('hex').slice(0, 12)
      const sw = readFileSync(swPath, 'utf8')
        .replace("'__PRECACHE_MANIFEST__'", JSON.stringify(urls))
        .replaceAll('__BUILD_ID__', buildId)
      writeFileSync(swPath, sw)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), pwaPrecache()],
})
