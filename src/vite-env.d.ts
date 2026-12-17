declare const __BUILD_YEAR__: number;

interface ImportMetaEnv {
  readonly VITE_REGISTRATION_ADMIN_EMAIL?: string;
  readonly VITE_REGISTRATION_ADMIN_WHATSAPP?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
