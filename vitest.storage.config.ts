import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['tests/storage-safety.test.ts'],
    fileParallelism: false,
    maxWorkers: 1,
    hookTimeout: 30_000,
  },
})
