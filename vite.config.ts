/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Settings for Vite, the tool that runs the frontend in development and builds it for a live site.
export default defineConfig({
  // Lets Vite understand React (.tsx files) and refresh the page as you save.
  plugins: [react()],

  css: {
    preprocessorOptions: {
      scss: {
        // Hides Sass warnings that come from installed packages (such as Carbon), not from our styles.
        quietDeps: true,
      },
    },
  },

  // The development server only (npm run dev). A live site does not use anything in this block.
  server: {
    // Connects the frontend to the backend: calls that start with these paths are passed on to the
    // backend (NestJS, port 3000). Every programme shares them: EmONC, MPDSR and administration.
    // To use another backend, change both targets and restart npm run dev.
    proxy: {
      // Sign-in and account calls. The path is passed on as it is:
      // /api/auth/login -> http://localhost:3000/api/auth/login
      '/api': {
        target: 'http://localhost:3000',
      },

      // All other data (EmONC, MPDSR, administration). /backend is replaced by /api, because every
      // backend address starts with /api:
      // /backend/emonc/cohorts/mine -> http://localhost:3000/api/emonc/cohorts/mine
      '/backend': {
        target: 'http://localhost:3000',
        rewrite: (path) => path.replace(/^\/backend/, '/api'),
      },
    },
  },
})
