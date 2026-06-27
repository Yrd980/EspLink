/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_AUTHING_ISSUER?: string;
  readonly VITE_AUTHING_CLIENT_ID?: string;
  readonly VITE_AUTHING_SCOPE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
