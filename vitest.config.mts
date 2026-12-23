import path from 'node:path';
import { defineConfig } from 'vitest/config';

const at = (folder: string) => path.resolve(import.meta.dirname, folder);

export default defineConfig({
  test: { include: ['tests/unit/**/*.test.ts'] },
  resolve: {
    alias: { 'server-only': at('tests/support/empty.ts'), '@content': at('content'), '@': at('src') },
  },
});
