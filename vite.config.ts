/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// const backend = 'http://10.50.80.242:33000'
const backend = 'http://localhost:3000'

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
      '/api': {
        target: backend,
      },

      '/backend': {
        target: backend,
        rewrite: (path) => path.replace(/^\/backend/, '/api'),
      },
    },
  },
})
