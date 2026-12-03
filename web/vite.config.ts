import { resolve } from 'node:path';
import preact from '@preact/preset-vite';
import { defineConfig } from 'vite';

const hier = import.meta.dirname;

// Aparte entrypoints per app. Geen gedeelde router: de kind-app is één pagina zonder
// hash-routing (iOS vraagt anders opnieuw om microfoontoestemming).
export default defineConfig({
  plugins: [preact()],
  build: {
    outDir: 'dist',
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
});
