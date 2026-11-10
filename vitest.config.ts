import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    projects: [
      { test: { name: 'domain', root: './packages/domain', environment: 'node' } },
      { test: { name: 'web', root: './apps/web', environment: 'node', include: ['src/**/*.test.ts'] } },
    ],
  },
})
