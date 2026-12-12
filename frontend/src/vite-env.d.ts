/// <reference types="vite/client" />

/** Set by vite.config.ts when the site is built. */
declare const __APP_VERSION__: string | undefined

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
