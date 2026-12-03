/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],

  css: {
    preprocessorOptions: {
      scss: {
        quietDeps: true,
      },
    },
  },

  server: {
    proxy: {
      // The backend (NestJS on port 3000): sign-in and the backend's /api routes.
      '/api': {
        target: 'http://localhost:3000',
      },

      // MPDSR and platform administration call the backend under /backend, which becomes /api.
      '/backend': {
        target: 'http://localhost:3000',
        rewrite: (path) => path.replace(/^\/backend/, '/api'),
      },

      // EmONC curriculum data — emoncdb.json
      '/emonc-api': {
        target: 'http://localhost:3001',
      },

      // Facility Assessment data — site-assessments.json
      '/assessment-api': {
        target: 'http://localhost:3001',
      },
    },
  },
})