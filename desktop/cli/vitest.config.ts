import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const cliDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      'sql.js': path.join(cliDir, 'node_modules/sql.js'),
      exceljs: path.join(cliDir, 'node_modules/exceljs'),
      unpdf: path.join(cliDir, 'node_modules/unpdf'),
    },
  },
  test: {
    include: ['src/**/*.test.ts'],
    testTimeout: 30_000,
  },
});
