# ADR 0003 — SQLite with SQLx migrations

## Status

Accepted

## Context

The desktop app must persist workspaces, repository membership, settings, favorites, recents, and operation history offline.

## Decision

Use **SQLite** with **SQLx** and versioned SQL migrations embedded in the Rust crate.

## Consequences

- Zero separate DB server for local use
- Schema evolution is explicit and reviewable
- Derived Git status is not stored as permanent truth
- Backup/export of a single DB file is straightforward later
