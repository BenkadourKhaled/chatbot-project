/* ============================================================
   MSW browser worker (dev / measurement only).

   Started from `main.tsx` behind `VITE_MSW === 'on'` (`npm run dev:msw`).
   ============================================================ */

import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';

export const worker = setupWorker(...handlers);
