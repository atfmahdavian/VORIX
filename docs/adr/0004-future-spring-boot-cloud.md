# ADR 0004 — Future Spring Boot cloud backend (separate)

## Status

Accepted (future)

## Context

Team collaboration, policy, and sync will eventually need a shared backend. Embedding a JVM service inside the desktop runtime would bloat distribution and complicate security boundaries.

## Decision

Keep the **desktop runtime free of Java/Spring Boot**. Introduce a **separate Spring Boot service** in a later phase for cloud concerns (identity, sync, org policy, shared automation metadata).

## Consequences

- Clear offline-first desktop architecture
- Cloud features become optional
- Contracts between desktop and cloud must be versioned when introduced
- No Phase 1 dependency on a running backend
