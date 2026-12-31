import { defineConfig } from '@playwright/test';

const port = Number(process.env['FCMATCH_STAGE4_E2E_PORT'] ?? '4400');
const apiBase = process.env['FCMATCH_STAGE4_API_BASE'] ?? 'http://localhost:3098/api/v1';
const storageOrigin = process.env['FCMATCH_STAGE4_STORAGE_ORIGIN'] ?? '';

const env: Record<string, string> = {};
for (const [key, value] of Object.entries(process.env)) {
  if (typeof value === 'string') env[key] = value;
}
env['PUBLIC_API_BASE_URL'] = apiBase;
if (storageOrigin) env['PUBLIC_EVIDENCE_STORAGE_ORIGIN'] = storageOrigin;

export default defineConfig({
  testDir: './e2e-real',
  fullyParallel: false,
  workers: 1,
  expect: { timeout: 20000 },
  use: {
    baseURL: `http://localhost:${port}`,
    browserName: 'chromium',
    trace: 'off',
  },
  webServer: {
    command: `node scripts/configure-env.mjs && node scripts/configure-csp.mjs && node node_modules/@angular/cli/bin/ng.js serve --port=${port} --prebundle=false --hmr=false`,
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
    timeout: 120_000,
    env,
  },
});
