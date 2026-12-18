import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['firestore.rules.e2e.ts'],
    environment: 'node',
  },
});
