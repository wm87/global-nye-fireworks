import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// https://vite.dev/config/
export default defineConfig({
  // Relative Pfade: die Seite läuft damit unter jedem Unterpfad,
  // z. B. https://<user>.github.io/<repo>/ auf GitHub Pages.
  base: './',
  plugins: [react()],
  build: {
    target: 'es2022',
    sourcemap: true,
    // Three.js liegt als eigener, nachgeladener Chunk knapp über der Standardgrenze von 500 kB
    chunkSizeWarningLimit: 700,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
