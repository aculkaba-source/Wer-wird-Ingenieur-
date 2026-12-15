/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Supabase project URL, e.g. https://abcdefgh.supabase.co (phase 3; optional) */
  readonly VITE_SUPABASE_URL?: string
  /** public publishable key (sb_publishable_…) or legacy anon key – never the secret/service_role key */
  readonly VITE_SUPABASE_ANON_KEY?: string
}
