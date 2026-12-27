import { test, expect } from '@playwright/test';
import { ACCOUNTS, login, openLogin } from './helpers';

test.describe('Authentification et contrôle d’accès', () => {
  test('refuse des identifiants invalides sans ouvrir de session', async ({ page }) => {
    await openLogin(page);

    await page.locator('#login-email').fill(ACCOUNTS.agent.email);
    await page.locator('#login-password').fill('mauvais-mot-de-passe');
    await page.getByRole('button', { name: 'Se connecter' }).click();

    await expect(page.getByText(/Identifiants incorrects/)).toBeVisible();
    await expect(page.locator('#login-email')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Mon espace' })).toHaveCount(0);
  });

  test('agent : accède à la saisie rapide, pas au paramétrage, puis se déconnecte', async ({
    page,
  }) => {
    await openLogin(page);
    await login(page, ACCOUNTS.agent);

    // Écran d'accueil du rôle agent.
    await expect(
      page.getByPlaceholder('Tapez une question pour voir les suggestions...')
    ).toBeVisible();
    await expect(
      page.locator('aside').getByRole('button', { name: 'Saisie rapide', exact: true })
    ).toHaveAttribute('aria-current', 'page');

    // Le menu latéral n'expose pas les écrans d'administration.
    await expect(
      page.locator('aside').getByRole('button', { name: 'Paramétrage', exact: true })
    ).toHaveCount(0);

    // Un accès direct par le hash ne contourne pas le RBAC côté UI.
    await page.evaluate(() => {
      window.location.hash = 'admin';
    });
    await expect(page.getByRole('heading', { name: 'Paramétrage', exact: true })).toHaveCount(0);
    await expect(
      page.getByPlaceholder('Tapez une question pour voir les suggestions...')
    ).toBeVisible();

    // Déconnexion : retour à l'écran de connexion.
    await page.getByRole('button', { name: 'Mon espace' }).click();
    await page.getByRole('button', { name: 'Se déconnecter' }).last().click();
    await expect(page.locator('#login-email')).toBeVisible();
  });
});
