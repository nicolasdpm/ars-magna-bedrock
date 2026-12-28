import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      // The real modules only exist inside the game; tests of src/runtime use these fakes.
      '@minecraft/server-ui': path.resolve(import.meta.dirname, 'tests/fakes/minecraftServerUi.ts'),
      '@minecraft/server': path.resolve(import.meta.dirname, 'tests/fakes/minecraftServer.ts'),
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    globals: false,
  },
});
