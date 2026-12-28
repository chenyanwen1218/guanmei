import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    exclude: ['e2e/**', 'node_modules/**', 'dist/**', 'tests/storage-safety.test.ts'],
    fileParallelism: false,
    maxWorkers: 1,
  },
})
