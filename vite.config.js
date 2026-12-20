import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

// FIXED PORTS - stops random ports like 63000 / 63961 and "Could not proxy request"
// Vite ALWAYS on 5173, Netlify Dev ALWAYS on 8888 and forwards to 5173
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    host: true,
  },
  preview: {
    port: 5173,
    strictPort: true,
  },
});
