import { resolve } from 'node:path';
import preact from '@preact/preset-vite';
import { defineConfig } from 'vite';

const hier = import.meta.dirname;

// Aparte entrypoints per app. Geen gedeelde router: de kind-app is één pagina zonder
// hash-routing (iOS vraagt anders opnieuw om microfoontoestemming).
// Review-r2: de nep-API's (nep-parameters in de URL) zitten alleen in dev en in de testbouw
// (`vite build --mode test` → dist-test, voor e2e). De productiebouw (dist, ook in Docker) heeft ze
// niet: zie src/nep-vlag.d.ts en server/test/productiebundel.test.ts.
export default defineConfig(({ mode }) => ({
  plugins: [preact()],
  define: { __NEP__: JSON.stringify(mode !== 'production') },
  build: {
    outDir: mode === 'test' ? 'dist-test' : 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        kind: resolve(hier, 'kind/index.html'),
        ouder: resolve(hier, 'ouder/index.html'),
        beheer: resolve(hier, 'beheer/index.html'),
        wizard: resolve(hier, 'wizard/index.html'),
      },
    },
  },
  server: {
    proxy: { '/api': 'http://localhost:8080' },
    // de vaste teksten staan in /prompts/vast, buiten web/
    fs: { allow: ['..'] },
  },
}));
