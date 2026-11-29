// vite.config.js — SwapX on Netlify + Supabase
// Base44 SDK / Base44 Vite plugin removed.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    host: true,
    // In local dev, /api/* will hit Netlify Functions once you run `netlify dev`.
    // Plain `npm run dev` will just serve the frontend.
    proxy: {
      '/api': 'http://localhost:8888',
    },
  },
  preview: {
    port: 4173,
    host: true,
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
  },
});
