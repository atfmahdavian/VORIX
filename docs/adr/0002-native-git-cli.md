# ADR 0002 — Native Git executable as source of truth

## Status

Accepted

## Context

Reimplementing Git in-process risks subtle divergence from user expectations and from the Git version installed on their machine.

## Decision

Use the **installed native `git` executable**. Invoke it through process APIs with argument arrays, structured/machine-readable flags where available, timeouts, and explicit error mapping.

## Consequences

- Behavior matches the user’s Git
- Must handle missing Git installs gracefully
- Performance depends on process spawning (acceptable for Phase 1; pool/session optimizations later)
- Hooks are only run when a user-initiated Git operation intentionally allows them
