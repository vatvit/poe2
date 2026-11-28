import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.POE2_E2E_PORT); // scripts/ports.env, passed in by _docker.sh
if (!PORT) throw new Error('POE2_E2E_PORT not set — run via scripts/test.sh');
export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'test-results',
  reporter: [['list']],
  use: { baseURL: `http://127.0.0.1:${PORT}`, viewport: { width: 1280, height: 800 } },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } }],
  webServer: { command: `node scripts/static-server.mjs ${PORT}`, url: `http://127.0.0.1:${PORT}/tree/index.html`, reuseExistingServer: false },
});
