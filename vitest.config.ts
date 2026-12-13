import { defineConfig } from 'vitest/config'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    clearMocks: true,
    // Wrangler telemetry adds ~3 s to every CLI call; the real-D1 suites then time out.
    env: {
      WRANGLER_SEND_METRICS: process.env.WRANGLER_SEND_METRICS || 'false',
      // The suites spawn the wrangler CLI hundreds of times; reusing its compiled bytecode cuts each start by ~15%.
      NODE_COMPILE_CACHE: process.env.NODE_COMPILE_CACHE || fileURLToPath(new URL('./node_modules/.cache/node-compile', import.meta.url)),
    },
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./', import.meta.url)),
    },
  },
})
