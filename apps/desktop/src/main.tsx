import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { useUiStore } from "./stores/ui-store";
import { nativeApi } from "./services/native";
import "./i18n";
import "./styles/globals.css";
import { applyStoredTheme } from "./lib/theme";

applyStoredTheme();

declare global {
  interface Window {
    __forgeUiStore?: typeof useUiStore;
    __forgeNative?: typeof nativeApi;
  }
}

if (import.meta.env.DEV) {
  window.__forgeUiStore = useUiStore;
  window.__forgeNative = nativeApi;
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
