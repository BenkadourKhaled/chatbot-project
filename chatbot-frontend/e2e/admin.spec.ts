import { test, expect } from '@playwright/test';
import { ACCOUNTS, askQuestion, login, openAdmin, openFromSidebar, openLogin } from './helpers';

test.describe('Administration — chatbot configurable et documents PDF', () => {
  test.beforeEach(async ({ page }) => {
    await openLogin(page);
    await login(page, ACCOUNTS.admin);
    await openAdmin(page);
  });

  test('chatbot configurable : bloc sources masqué par défaut, activable et persistant', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Chatbot', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Identité du chatbot' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Suggestions de questions' })).toBeVisible();

    const toggle = page.getByLabel('Afficher le bloc sources');
    await expect(toggle).not.toBeChecked();
    await toggle.check();
    await expect(toggle).toBeChecked();

    // Persistance : le réglage survit au rechargement complet de l'application.
    await page.reload();
    await expect(page.locator('main').getByRole('heading', { name: 'Paramétrage', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Chatbot', exact: true }).click();
    await expect(page.getByLabel('Afficher le bloc sources')).toBeChecked();

    // Effet visible côté assistant : le bloc « Sources officielles (n) » apparaît.
    await openFromSidebar(page, 'Assistant Q/R');
    await expect(page.locator('#chatbot-question')).toBeVisible();
    await askQuestion(page, 'Comment obtenir un duplicata de ma facture ?');
    await expect(
      page.getByRole('log').getByText('Réponse officielle vérifiée', { exact: true })
    ).toBeVisible();
    await expect(page.getByText(/^Sources officielles \(\d+\)$/)).toBeVisible();

    // Retour à l'état par défaut : bloc masqué.
    await openAdmin(page);
    await page.getByRole('button', { name: 'Chatbot', exact: true }).click();
    await page.getByLabel('Afficher le bloc sources').uncheck();
    await expect(page.getByLabel('Afficher le bloc sources')).not.toBeChecked();
  });

  test('documents PDF : la console d’ingestion se charge pour l’admin', async ({ page }) => {
    const listPromise = page.waitForResponse(
      (res) =>
        res.url().includes('/api/v1/admin/kb/documents') &&
        res.request().method() === 'GET'
    );
    await page.getByRole('button', { name: 'Documents PDF', exact: true }).click();

    const listResponse = await listPromise;
    expect(listResponse.status()).toBe(200);
    await expect(page.getByText('Importer un PDF').first()).toBeVisible();
    await expect(page.getByText(/approbation requise pour le chatbot/)).toBeVisible();
    await expect(page.getByText(/^Documents\s*\(\d+\)$/)).toBeVisible();
  });
});
