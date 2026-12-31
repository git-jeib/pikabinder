import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// only the code of this build may run on the page, and it may only talk to my own database
const lock = (): Plugin => ({
  name: 'lock', apply: 'build', enforce: 'post',
  closeBundle() {
    const file = path.resolve(import.meta.dirname, 'dist/index.html'), html = readFileSync(file, 'utf8')
    const codes = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(m => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`)
    const rules = [`default-src 'none'`, `script-src ${codes.join(' ')}`, `style-src 'unsafe-inline'`, `img-src 'self' https: data: blob:`, 'font-src data:', 'connect-src https://vdmkllcsvzolvjbxycum.supabase.co data: blob:', `base-uri 'none'`, `form-action 'none'`].join('; ')
    writeFileSync(file, html.replace(/<head>/, () => `<head><meta http-equiv="Content-Security-Policy" content="${rules}">`))
  },
})

// changes when the binder may look different, so slow phones make its pictures anew (see src/keep.ts)
const look = createHash('sha256').update(['Binder3D.tsx', 'settings.ts'].map(f => readFileSync(path.resolve(import.meta.dirname, 'src', f), 'utf8')).join('').replace(/\r/g, '')).digest('hex').slice(0, 12)

// everything is packed into one index.html that opens with a double-click, except what's in public: that is fetched later
export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile(), lock()],
  define: { __LOOK__: JSON.stringify(look) },
  resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
})
