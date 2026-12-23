import { readFileSync } from 'node:fs'
import { defineConfig } from 'vitest/config'

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

export default defineConfig({
  // Relative paths so the build can be hosted from any folder or wrapped in a native shell.
  base: './',
  define: { __VERSION__: JSON.stringify(version) },
  optimizeDeps: { entries: ['index.html'] },
  test: { include: ['test/unit/**/*.test.ts'], setupFiles: ['test/unit/setup.ts'] },
  build: { chunkSizeWarningLimit: 1000 },
})
