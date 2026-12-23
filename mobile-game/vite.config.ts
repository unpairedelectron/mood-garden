import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

export default defineConfig({
  // Relative paths so the build can be hosted from any folder or wrapped in a native shell.
  base: './',
  define: { __VERSION__: JSON.stringify(version) },
  build: { chunkSizeWarningLimit: 1000 },
})
