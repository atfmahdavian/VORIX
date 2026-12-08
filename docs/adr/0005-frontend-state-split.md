# ADR 0005 — Zustand + TanStack Query state split

## Status

Accepted

## Context

Desktop apps mix ephemeral UI concerns (palette open, active view) with async native data (settings, repositories) that benefit from caching and invalidation.

## Decision

- **Zustand** for client UI state
- **TanStack Query** for asynchronous native/server operations and cache
- **Zod** for runtime validation of shared shapes where appropriate

## Consequences

- Avoids stuffing remote/native data into ad-hoc global stores
- Makes loading/error/empty states consistent
- Keeps IPC results cacheable and refetchable after mutations
