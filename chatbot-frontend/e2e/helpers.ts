import { expect, type Page } from '@playwright/test';

/** Comptes de démonstration seedés par `db/seed-test-users.sql`. */
export const ACCOUNTS = {
  agent: { email: 'agent@demo.example', password: 'agent123' },
  admin: { email: 'admin@demo.example', password: 'admin123' },
} as const;

/**
 * Ouvre l'application sur la page de connexion, en français et sans
 * l'onboarding de première visite (stockage local prérempli).
 */
export async function openLogin(page: Page): Promise<void> {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('app-lang', 'fr');
      localStorage.setItem('app-onboarded', 'true');
    } catch {
      /* stockage indisponible : le scénario échouera plus loin, rien à faire ici */
    }
  });
  await page.goto('/');
  await expect(page.locator('#login-email')).toBeVisible();
}

/** Connexion réelle via l'API Spring Boot (JWT). */
export async function login(
  page: Page,
  account: { email: string; password: string }
): Promise<void> {
  await page.locator('#login-email').fill(account.email);
  await page.locator('#login-password').fill(account.password);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.locator('#login-email')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Mon espace' })).toBeVisible();
}

/** Ouvre une route via la barre latérale (respecte le RBAC du rôle connecté). */
export async function openFromSidebar(page: Page, label: string): Promise<void> {
  await page.locator('aside').getByRole('button', { name: label, exact: true }).click();
}

/** Ouvre l'écran de paramétrage (rôles autorisés uniquement). */
export async function openAdmin(page: Page): Promise<void> {
  await openFromSidebar(page, 'Paramétrage');
  await expect(page.locator('main').getByRole('heading', { name: 'Paramétrage', exact: true })).toBeVisible();
}

/**
 * Saisit une question dans l'assistant, l'envoie et attend la fin du
 * streaming (le champ redevient actif quand la réponse est complète).
 */
export async function askQuestion(page: Page, question: string): Promise<void> {
  const input = page.locator('#chatbot-question');
  await expect(input).toBeEnabled();
  await input.fill(question);
  await page.getByRole('button', { name: 'Envoyer' }).click();
  await expect(page.getByRole('log').getByText(question, { exact: true })).toBeVisible();
  await expect(input).toBeEnabled({ timeout: 45_000 });
}
