pub mod branch_service;
pub mod clone_service;
pub mod commit_service;
pub mod diagnostics;
pub mod diff_service;
pub mod discovery;
pub mod git_progress;
pub mod group_service;
pub mod history_service;
pub mod identity_service;
pub mod integration_service;
pub mod remote_service;
pub mod repo_context;
pub mod repo_lock;
pub mod repository;
pub mod settings;
pub mod staging;
pub mod stash_service;
pub mod status_service;
pub mod workspace;

#[cfg(test)]
mod phase1_audit_tests;

#[cfg(test)]
mod phase2_git_tests;
