import { defineConfig } from 'vitest/config';

// Keeps vitest from walking up to the root app's config (which needs the
// root node_modules) when the CLI is tested on its own, as CI does.
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
  },
});
