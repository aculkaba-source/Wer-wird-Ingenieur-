/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/react" />

interface ImportMetaEnv {
  /** Supabase project URL, e.g. https://abcdefgh.supabase.co (phase 3; optional) */
  readonly VITE_SUPABASE_URL?: string
  /** public publishable key (sb_publishable_…) or legacy anon key – never the secret/service_role key */
  readonly VITE_SUPABASE_ANON_KEY?: string
}

/** short commit hash of this build (set in vite.config.ts) */
declare const __APP_VERSION__: string
/** ISO time of this build */
declare const __BUILD_DATE__: string

interface Window {
  /** start guard (index.html): the app has rendered, no recovery needed */
  __wwiStarted?: () => void
  /** start guard (index.html): empties the offline cache once and reloads (true); force also after the start */
  __wwiRecover?: (force: boolean) => boolean
}
