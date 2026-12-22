/// <reference types="vite/client" />
declare const __APP_VERSION__: string
interface ImportMetaEnv {
  /** The Apps Script web app URL for the public study page (set in Vercel, never committed). */
  readonly VITE_STUDY_URL?: string
}
