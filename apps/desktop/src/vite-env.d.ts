/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_RUNTIME?: "web" | "tauri" | "";
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
