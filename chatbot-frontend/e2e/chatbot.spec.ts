import { test, expect } from '@playwright/test';
import { ACCOUNTS, askQuestion, login, openFromSidebar, openLogin } from './helpers';

test.describe('Assistant Q/R — réponses sourcées et garde-fous', () => {
  test.beforeEach(async ({ page }) => {
    await openLogin(page);
    await login(page, ACCOUNTS.agent);
    await openFromSidebar(page, 'Assistant Q/R');
    await expect(page.locator('#chatbot-question')).toBeVisible();
  });

  test('réponse officielle en streaming SSE, bloc sources masqué par défaut', async ({ page }) => {
    const log = page.getByRole('log');
    await expect(page.getByText('Exemples de questions')).toBeVisible();
    await expect(page.getByText('Réponses officielles uniquement')).toBeVisible();

    const question = 'Comment obtenir un duplicata de ma facture ?';
    const streamPromise = page.waitForResponse(
      (res) => res.url().includes('/api/v1/chat/answer/stream') && res.request().method() === 'POST'
    );

    await askQuestion(page, question);

    // Le flux SSE est bien utilisé (et non l'endpoint JSON classique).
    const stream = await streamPromise;
    expect(stream.status()).toBe(200);
    expect(stream.headers()['content-type']).toContain('text/event-stream');

    await expect(log.getByText(question, { exact: true })).toBeVisible();
    await expect(log.getByText('Réponse officielle vérifiée', { exact: true })).toBeVisible();
    await expect(log.getByText(/Téléchargez votre facture/)).toBeVisible();
    await expect(log.getByText('Français', { exact: true })).toBeVisible();

    // Par défaut, le bloc « Sources officielles (n) » n'est pas affiché.
    await expect(page.getByText(/^Sources officielles \(\d+\)$/)).toHaveCount(0);
  });

  test('refus explicite hors source officielle (NO_ANSWER), aucune invention', async ({ page }) => {
    const log = page.getByRole('log');

    await askQuestion(page, 'Quelle est la météo demain à Alger ?');

    await expect(log.getByText('Aucune source officielle', { exact: true }).first()).toBeVisible();
    await expect(log.getByText(/Je n'ai pas trouvé de source officielle/)).toBeVisible();
    await expect(page.getByText(/^Sources officielles \(\d+\)$/)).toHaveCount(0);
  });

  test('question en arabe : langue détectée et réponse rendue en RTL', async ({ page }) => {
    const log = page.getByRole('log');

    await askQuestion(page, 'كيف أحصل على نسخة من فاتورتي؟');

    await expect(log.getByText('Réponse officielle vérifiée', { exact: true })).toBeVisible();
    await expect(log.getByText('Arabe', { exact: true })).toBeVisible();
    const answer = log.locator('div[dir="auto"]').filter({ hasText: 'الجواب الرسمي' });
    await expect(answer).toBeVisible();
    await expect(answer).toHaveCSS('direction', 'rtl');
  });

  test('DLP : une donnée personnelle bloque l’envoi avant le backend', async ({ page }) => {
    const log = page.getByRole('log');
    let chatRequests = 0;
    page.on('request', (req) => {
      if (req.url().includes('/api/v1/chat/')) chatRequests += 1;
    });

    const question = 'Mon numéro est 0550123456, comment réinitialiser mon mot de passe ?';
    await page.locator('#chatbot-question').fill(question);
    await page.getByRole('button', { name: 'Envoyer' }).click();

    await expect(page.getByText('Question non envoyée', { exact: true })).toBeVisible();
    await expect(page.getByText(/Votre question contient une donnée personnelle/)).toBeVisible();
    expect(chatRequests).toBe(0);
    // La question sensible n'est jamais ajoutée au fil de conversation.
    await expect(log.getByText(/0550123456/)).toHaveCount(0);
  });
});
