import { request } from '@playwright/test';

/**
 * Preflight : échoue tout de suite avec un message clair si l'API n'est pas
 * joignable, plutôt que de laisser chaque scénario expirer sur la connexion.
 */
export default async function globalSetup(): Promise<void> {
  const apiUrl = process.env.E2E_API_URL ?? 'http://localhost:8086';
  const context = await request.newContext();
  try {
    // Toute réponse HTTP (405/403/…) prouve que le serveur écoute.
    const response = await context.get(`${apiUrl}/api/v1/auth/authenticate`, { timeout: 10_000 });
    if (response.status() >= 500) {
      throw new Error(`HTTP ${response.status()}`);
    }
  } catch (error) {
    throw new Error(
      `Backend injoignable sur ${apiUrl} (${(error as Error).message}). ` +
        'Démarrez PostgreSQL et Spring Boot, puis relancez les tests E2E ' +
        '(voir README, section « Installation et démarrage »).'
    );
  } finally {
    await context.dispose();
  }
}
