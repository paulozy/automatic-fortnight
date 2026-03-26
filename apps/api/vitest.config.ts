import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Tests share a database — run files sequentially to avoid interference
    fileParallelism: false,
  },
});
