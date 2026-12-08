# ADR 0001 — Tauri 2 desktop shell

## Status

Accepted

## Context

We need a cross-platform desktop application with a premium web-based UI and a strong native core for Git process control and local persistence.

## Decision

Use **Tauri 2** with a React + TypeScript + Vite frontend and a Rust backend.

## Consequences

- Smaller binaries and memory footprint than Electron for equivalent UI
- Native capabilities gated by Tauri permissions/capabilities
- Requires platform WebView dependencies (system WebKit on macOS)
- Frontend engineers can iterate quickly while systems logic stays in Rust
