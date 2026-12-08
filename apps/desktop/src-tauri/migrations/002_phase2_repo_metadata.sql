-- Phase 2: repository metadata for bare detection and refresh tracking.
-- Derived Git status is never stored as permanent truth.

ALTER TABLE repositories ADD COLUMN is_bare INTEGER NOT NULL DEFAULT 0
    CHECK (is_bare IN (0, 1));

ALTER TABLE repositories ADD COLUMN last_scanned_at TEXT;

CREATE TABLE IF NOT EXISTS discovery_exclusions (
    id TEXT PRIMARY KEY NOT NULL,
    pattern TEXT NOT NULL UNIQUE CHECK (length(trim(pattern)) > 0),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

INSERT OR IGNORE INTO discovery_exclusions (id, pattern) VALUES
    ('default-node_modules', 'node_modules'),
    ('default-target', 'target'),
    ('default-dist', 'dist'),
    ('default-build', 'build'),
    ('default-vendor', 'vendor'),
    ('default-dot-git', '.git');
