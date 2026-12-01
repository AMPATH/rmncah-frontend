/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],

  test: {
    // Tests run MPDSR on db.json whatever .env.local says (VITE_MPDSR_SOURCE=backend is for
    // trying the app against the backend; the backend paths have their own tests).
    env: { VITE_MPDSR_SOURCE: '' },
  },

  css: {
    preprocessorOptions: {
      scss: {
        quietDeps: true,
      },
    },
  },

  server: {
    proxy: {
      // MPDSR and other programme data — mpdsrdb.json
      // Sign-in goes to the real backend (NestJS on port 3000, which keeps the /api prefix).
      // It must come before '/api' so it matches first.
      '/api/auth': {
        target: 'http://localhost:3000',
      },

      // MPDSR lists already served by the real backend. Add each one here as it moves off db.json.
      '/api/icd11-causes': {
        target: 'http://localhost:3000',
      },
      '/api/contributing-factors': {
        target: 'http://localhost:3000',
      },

      // Platform administration (users, roles, places) on the real backend. MPDSR still has its
      // own /api/users in db.json, so these use /backend, which becomes /api on the backend.
      '/backend': {
        target: 'http://localhost:3000',
        rewrite: (path) => path.replace(/^\/backend/, '/api'),
      },

      // MPDSR and other programme data — db.json
      '/api': {
        target: 'http://localhost:3001',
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