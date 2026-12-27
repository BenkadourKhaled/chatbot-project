import { defineConfig } from '@playwright/test';

/**
 * Tests E2E « smoke » exécutés contre la vraie stack :
 * front-end (build de production servi par `vite preview` + proxy /api),
 * API Spring Boot et PostgreSQL.
 *
 * Prérequis :
 *  - backend Spring Boot sur http://localhost:8086
 *    (surchargeable via E2E_API_URL et API_PROXY_TARGET) ;
 *  - base initialisée et seedée avec les comptes de démonstration
 *    (`db/seed-test-users.sql`, `db/seed-questions.sql`) ;
 *  - navigateur Playwright installé (`npx playwright install chromium`).
 *
 * Playwright construit le front et démarre `vite preview` automatiquement
 * s'il n'écoute pas déjà sur E2E_PORT (4173 par défaut).
 */
const PORT = Number(process.env.E2E_PORT ?? 4173);
const BASE_URL = process.env.E2E_BASE_URL ?? `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  outputDir: './test-results',
  fullyParallel: false,
  // Un seul worker : le backend est partagé et le chatbot limite à
  // 20 questions par minute et par utilisateur.
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  forbidOnly: !!process.env.CI,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI
    ? [['github'], ['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]]
    : [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    baseURL: BASE_URL,
    locale: 'fr-FR',
    viewport: { width: 1440, height: 900 },
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: process.env.E2E_NO_WEBSERVER
    ? undefined
    : {
        command: `npm run build && npm run preview -- --host 127.0.0.1 --port ${PORT} --strictPort`,
        url: BASE_URL,
        reuseExistingServer: !process.env.CI,
        timeout: 180_000,
      },
});
