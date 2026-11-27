/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_BASE_API_URL: string;
  readonly VITE_ENCRYPTION_TOKEN: string;
  readonly VITE_BUILD_ID: string;
  readonly VITE_APP_VERSION: string;
  readonly VITE_MOCK_AUTH: string;
  readonly VITE_APP_ID: string;
  readonly VITE_BASE_API_PANELS: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
