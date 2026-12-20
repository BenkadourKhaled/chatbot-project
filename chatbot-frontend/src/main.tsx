import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Self-hosted webfonts first, so the @font-face rules are registered before
// any component paints. There is no stylesheet request to a third-party CDN.
import './design/fonts.css';
import App from './App.tsx';
import './index.css';
import './design/tokens.css';

const root = createRoot(document.getElementById('root')!);

function render() {
  root.render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}

// Dev-only mock harness (`npm run dev:msw`) serving the 50 000-row synthetic
// corpus, so the UI can be measured at the target volume without seeding it
// into PostgreSQL. `VITE_MSW` is inlined at build time, so this whole branch —
// dynamic import included — is dropped from a production bundle.
if ((import.meta.env.VITE_MSW as string | undefined) === 'on') {
  import('./mocks/browser')
    .then(({ worker }) => worker.start({ onUnhandledRequest: 'bypass' }))
    .catch(() => undefined)
    .then(render);
} else {
  render();
  /* Lot 4.7 — service worker : enveloppe pré-cachée (résilience hors-ligne
     sur lien lent), STRICTEMENT jamais de réponse d'API (voir public/sw.js).
     Aucun enregistrement en dev/HMR ni sous le harnais MSW. La mise en
     service d'un déploiement est immédiate: le SW fait skipWaiting à
     l'installation. */
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  }
}
