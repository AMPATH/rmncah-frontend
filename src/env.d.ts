// The settings read from .env files. Every VITE_ variable the app uses is listed here,
// so a missing or misspelled one is caught by TypeScript.
interface ImportMetaEnv {
  readonly VITE_API_BASE_URL: string;
  // Minutes with no activity before a tab signs out (15 when not set).
  readonly VITE_IDLE_TIMEOUT_MINUTES?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
