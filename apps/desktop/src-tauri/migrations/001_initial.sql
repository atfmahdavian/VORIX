-- Phase 1 schema: workspaces, groups, repositories, settings, recents, favorites, history.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS workspaces (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL CHECK (length(trim(name)) > 0),
    root_path TEXT NOT NULL UNIQUE CHECK (length(trim(root_path)) > 0),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_workspaces_updated_at ON workspaces (updated_at DESC);

CREATE TABLE IF NOT EXISTS repository_groups (
    id TEXT PRIMARY KEY NOT NULL,
    workspace_id TEXT NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (length(trim(name)) > 0),
    parent_group_id TEXT REFERENCES repository_groups (id) ON DELETE SET NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    UNIQUE (workspace_id, name, parent_group_id)
);

CREATE INDEX IF NOT EXISTS idx_repository_groups_workspace
    ON repository_groups (workspace_id, sort_order);

CREATE TABLE IF NOT EXISTS repositories (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL CHECK (length(trim(name)) > 0),
    path TEXT NOT NULL UNIQUE CHECK (length(trim(path)) > 0),
    remote_url TEXT,
    group_id TEXT REFERENCES repository_groups (id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_repositories_group ON repositories (group_id);
CREATE INDEX IF NOT EXISTS idx_repositories_name ON repositories (name);

CREATE TABLE IF NOT EXISTS workspace_repositories (
    workspace_id TEXT NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
    repository_id TEXT NOT NULL REFERENCES repositories (id) ON DELETE CASCADE,
    added_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    PRIMARY KEY (workspace_id, repository_id)
);

CREATE INDEX IF NOT EXISTS idx_workspace_repositories_repo
    ON workspace_repositories (repository_id);

CREATE TABLE IF NOT EXISTS application_settings (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS recent_repositories (
    repository_id TEXT PRIMARY KEY NOT NULL REFERENCES repositories (id) ON DELETE CASCADE,
    opened_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_recent_repositories_opened
    ON recent_repositories (opened_at DESC);

CREATE TABLE IF NOT EXISTS favorite_repositories (
    repository_id TEXT PRIMARY KEY NOT NULL REFERENCES repositories (id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS operation_history (
    id TEXT PRIMARY KEY NOT NULL,
    operation_type TEXT NOT NULL CHECK (length(trim(operation_type)) > 0),
    target_path TEXT,
    status TEXT NOT NULL CHECK (status IN ('success', 'failure', 'cancelled')),
    message TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_operation_history_created
    ON operation_history (created_at DESC);
