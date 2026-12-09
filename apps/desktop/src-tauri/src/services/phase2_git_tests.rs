#[cfg(test)]
mod tests {
    use std::path::PathBuf;
    use std::process::Command;

    use crate::db::init_database;
    use crate::git::detect::resolve_git_executable;
    use crate::git::discovery::{scan_for_repositories, DiscoveryScanOptions};
    use crate::git::runner::GitRunner;
    use crate::services::branch_service::BranchService;
    use crate::services::clone_service::CloneService;
    use crate::services::commit_service::CommitService;
    use crate::services::diff_service::DiffService;
    use crate::services::history_service::HistoryService;
    use crate::services::remote_service::RemoteService;
    use crate::services::repo_lock::RepoLockRegistry;
    use crate::services::repository::{RegisterRepositoryInput, RepositoryService};
    use crate::services::staging::StagingService;
    use crate::services::status_service::StatusService;
    use crate::services::workspace::{CreateWorkspaceInput, WorkspaceService};

    fn configure_git_template() -> tempfile::TempDir {
        let template = tempfile::tempdir().expect("template");
        // Avoid copying sample hooks (blocked in some CI/sandbox environments).
        std::env::set_var("GIT_TEMPLATE_DIR", template.path());
        template
    }

    async fn test_git_runner() -> GitRunner {
        let git = resolve_git_executable(None).expect("git on path");
        GitRunner::new(git)
    }

    fn run_git(cwd: &std::path::Path, args: &[&str]) {
        let status = Command::new("git").current_dir(cwd).args(args).status();
        assert!(status.expect("spawn").success(), "git {:?} failed", args);
    }

    #[tokio::test]
    async fn phase2_git_workflow_local_remote_without_network() {
        let _template = configure_git_template();
        let temp = tempfile::tempdir().expect("tempdir");
        let root = temp.path();

        let bare_path = root.join("origin.git");
        std::fs::create_dir_all(&bare_path).expect("bare dir");
        run_git(&bare_path, &["init", "--bare"]);

        let clone_path = root.join("client");
        run_git(
            root,
            &["clone", bare_path.to_str().expect("path"), "client"],
        );

        run_git(&clone_path, &["config", "user.email", "forge@test.local"]);
        run_git(&clone_path, &["config", "user.name", "Forge Test"]);
        std::fs::write(clone_path.join("hello.txt"), "hello\n").expect("write");
        run_git(&clone_path, &["add", "hello.txt"]);
        run_git(&clone_path, &["commit", "-m", "initial"]);
        run_git(&clone_path, &["push", "-u", "origin", "main"]);

        let runner = test_git_runner().await;

        let status = StatusService::load_status(&runner, &clone_path, None, None)
            .await
            .expect("status");
        assert_eq!(status.branch.head.as_deref(), Some("main"));

        let branches = BranchService::list_branches(&runner, &clone_path)
            .await
            .expect("branches");
        assert!(branches.iter().any(|b| b.is_current));

        BranchService::create_branch(&runner, &clone_path, "feature/test", true, None, None)
            .await
            .expect("branch");
        std::fs::write(clone_path.join("feature.txt"), "data\n").expect("write");
        StagingService::stage_paths(
            &runner,
            &clone_path,
            &["feature.txt".to_string()],
            None,
            None,
        )
        .await
        .expect("stage");

        let commit =
            CommitService::commit(&runner, &clone_path, "feature commit", false, None, None)
                .await
                .expect("commit");
        assert!(!commit.commit_sha.is_empty());

        RemoteService::push(
            &runner,
            &clone_path,
            "origin",
            "feature/test",
            true,
            false,
            None,
            None,
        )
        .await
        .expect("push");

        let mirror = root.join("mirror");
        CloneService::clone_repository(
            &runner,
            &bare_path.display().to_string(),
            &mirror,
            false,
            None,
            None,
        )
        .await
        .expect("clone bare local");

        RemoteService::fetch(&runner, &mirror, Some("origin"), None, None)
            .await
            .expect("fetch");

        let history = HistoryService::list_commits(&runner, &mirror, 5, None, None)
            .await
            .expect("history");
        assert!(!history.commits.is_empty());

        std::fs::write(clone_path.join("hello.txt"), "hello world\n").expect("mutate");
        let diff = DiffService::diff(
            &runner,
            &clone_path,
            "unstaged",
            Some("hello.txt"),
            None,
            None,
            None,
            None,
        )
        .await
        .expect("diff");
        assert!(diff.raw.contains("hello") || diff.additions > 0);

        // Unstage / amend / history search / binary diff / branch delete guard.
        StagingService::stage_paths(&runner, &clone_path, &["hello.txt".to_string()], None, None)
            .await
            .expect("stage hello");
        StagingService::unstage_paths(&runner, &clone_path, &["hello.txt".to_string()], None, None)
            .await
            .expect("unstage hello");
        StagingService::discard_paths(&runner, &clone_path, &["hello.txt".to_string()], None, None)
            .await
            .expect("discard hello edits");

        BranchService::checkout_branch(&runner, &clone_path, "main", None, None)
            .await
            .expect("checkout main");
        std::fs::write(clone_path.join("amend.txt"), "one\n").expect("write amend");
        StagingService::stage_paths(&runner, &clone_path, &["amend.txt".to_string()], None, None)
            .await
            .expect("stage amend");
        CommitService::commit(&runner, &clone_path, "base amend", false, None, None)
            .await
            .expect("base commit");
        std::fs::write(clone_path.join("amend.txt"), "two\n").expect("rewrite amend");
        StagingService::stage_paths(&runner, &clone_path, &["amend.txt".to_string()], None, None)
            .await
            .expect("stage amend2");
        let amended =
            CommitService::commit(&runner, &clone_path, "base amend fixed", true, None, None)
                .await
                .expect("amend commit");
        assert!(!amended.commit_sha.is_empty());

        let searched =
            HistoryService::list_commits(&runner, &clone_path, 20, None, Some("base amend"))
                .await
                .expect("history search");
        assert!(searched
            .commits
            .iter()
            .any(|c| c.subject.contains("base amend")));

        std::fs::write(clone_path.join("blob.bin"), [0_u8, 1, 2, 255, 0]).expect("binary");
        StagingService::stage_paths(&runner, &clone_path, &["blob.bin".to_string()], None, None)
            .await
            .expect("stage binary");
        let binary_diff = DiffService::diff(
            &runner,
            &clone_path,
            "staged",
            Some("blob.bin"),
            None,
            None,
            None,
            None,
        )
        .await
        .expect("binary diff");
        assert!(
            binary_diff.is_binary
                || binary_diff.raw.contains("Binary")
                || binary_diff.additions > 0
                || binary_diff.lines.iter().any(|l| l.kind == "meta")
        );

        let delete_current =
            BranchService::delete_branch(&runner, &clone_path, "main", false, None, None).await;
        assert!(delete_current.is_err(), "must not delete current branch");

        // Reject path traversal in staging inputs.
        let traversal = StagingService::stage_paths(
            &runner,
            &clone_path,
            &["../outside.txt".to_string()],
            None,
            None,
        )
        .await;
        assert!(traversal.is_err());

        // Pull --ff-only conflict: diverge local and remote.
        let other = root.join("other");
        run_git(root, &["clone", bare_path.to_str().expect("path"), "other"]);
        run_git(&other, &["config", "user.email", "other@test.local"]);
        run_git(&other, &["config", "user.name", "Other"]);
        std::fs::write(other.join("remote-only.txt"), "remote\n").expect("write");
        run_git(&other, &["add", "remote-only.txt"]);
        run_git(&other, &["commit", "-m", "remote tip"]);
        run_git(&other, &["push", "origin", "main"]);

        std::fs::write(clone_path.join("local-only.txt"), "local\n").expect("write local");
        StagingService::stage_paths(
            &runner,
            &clone_path,
            &["local-only.txt".to_string()],
            None,
            None,
        )
        .await
        .expect("stage local");
        CommitService::commit(&runner, &clone_path, "local tip", false, None, None)
            .await
            .expect("local commit");
        let pull_err = RemoteService::pull(
            &runner,
            &clone_path,
            Some("origin"),
            Some("main"),
            None,
            None,
            None,
        )
        .await;
        assert!(pull_err.is_err(), "diverged history must fail ff-only pull");
    }

    #[tokio::test]
    async fn discovery_init_and_repository_registration() {
        let _template = configure_git_template();
        let temp = tempfile::tempdir().expect("tempdir");
        let app_data = PathBuf::from(temp.path()).join("app");
        let (pool, _) = init_database(&app_data).await.expect("db");

        let workspace_root = temp.path().join("workspace");
        std::fs::create_dir_all(&workspace_root).expect("workspace");

        let workspace = WorkspaceService::create(
            &pool,
            CreateWorkspaceInput {
                name: "Phase 2".into(),
                root_path: Some(workspace_root.display().to_string()),
            },
        )
        .await
        .expect("workspace");

        let runner = test_git_runner().await;
        let nested = workspace_root.join("apps").join("demo");
        CloneService::init_repository(&runner, &nested, false, None, None)
            .await
            .expect("init");

        let found = scan_for_repositories(&DiscoveryScanOptions::with_defaults(
            workspace_root.clone(),
            5,
        ))
        .expect("discover");
        assert_eq!(found.len(), 1);
        assert_eq!(found[0].path, nested);

        let row = RepositoryService::register(
            &pool,
            None,
            RegisterRepositoryInput {
                path: nested.display().to_string(),
                workspace_id: workspace.id,
                group_id: None,
                name: None,
            },
        )
        .await
        .expect("register");

        assert!(!row.is_bare);
        assert!(row.last_scanned_at.is_some());

        let refreshed = RepositoryService::refresh_metadata(&pool, None, &row.id)
            .await
            .expect("refresh");
        assert_eq!(refreshed.id, row.id);
    }

    #[tokio::test]
    async fn repo_lock_serializes_parallel_operations() {
        use std::sync::Arc;
        use tokio::sync::Mutex;

        let registry = Arc::new(RepoLockRegistry::new());
        let temp = tempfile::tempdir().expect("tempdir");
        let path = Arc::new(temp.path().join("repo"));
        std::fs::create_dir_all(path.as_ref()).expect("dir");

        let order = Arc::new(Mutex::new(Vec::new()));
        let a = {
            let registry = Arc::clone(&registry);
            let path = Arc::clone(&path);
            let order = Arc::clone(&order);
            tokio::spawn(async move {
                let _guard = registry.try_acquire(&path).await.expect("lock a");
                order.lock().await.push("a-start");
                tokio::time::sleep(std::time::Duration::from_millis(50)).await;
                order.lock().await.push("a-end");
            })
        };
        tokio::time::sleep(std::time::Duration::from_millis(10)).await;
        let b = {
            let registry = Arc::clone(&registry);
            let path = Arc::clone(&path);
            let order = Arc::clone(&order);
            tokio::spawn(async move {
                let _guard = registry.try_acquire(&path).await.expect("lock b");
                order.lock().await.push("b");
            })
        };
        a.await.expect("join a");
        b.await.expect("join b");
        assert_eq!(
            order.lock().await.clone(),
            vec!["a-start", "a-end", "b"]
        );
    }

    #[tokio::test]
    async fn history_pagination_and_remote_checkout_use_real_git() {
        let _template = configure_git_template();
        let temp = tempfile::tempdir().expect("tempdir");
        let root = temp.path();
        let bare = root.join("origin.git");
        std::fs::create_dir_all(&bare).expect("bare");
        run_git(&bare, &["init", "--bare", "--initial-branch", "main"]);

        let client = root.join("client");
        run_git(root, &["clone", bare.to_str().expect("path"), "client"]);
        run_git(&client, &["config", "user.email", "forge@test.local"]);
        run_git(&client, &["config", "user.name", "Forge Test"]);

        for n in 1..=3 {
            std::fs::write(client.join(format!("f{n}.txt")), format!("{n}\n")).expect("write");
            run_git(&client, &["add", "."]);
            run_git(&client, &["commit", "-m", &format!("commit {n}")]);
        }
        run_git(&client, &["push", "-u", "origin", "main"]);
        run_git(&client, &["checkout", "-b", "feature/one"]);
        std::fs::write(client.join("feature.txt"), "feature\n").expect("write");
        run_git(&client, &["add", "feature.txt"]);
        run_git(&client, &["commit", "-m", "feature work"]);
        run_git(&client, &["push", "-u", "origin", "feature/one"]);
        run_git(&client, &["checkout", "main"]);

        let runner = test_git_runner().await;
        let page = HistoryService::list_commits(&runner, &client, 2, None, None)
            .await
            .expect("first page");
        assert_eq!(page.commits.len(), 2);
        let cursor = page.next_cursor.expect("cursor");
        let next = HistoryService::list_commits(&runner, &client, 2, Some(&cursor), None)
            .await
            .expect("second page");
        assert!(!next.commits.is_empty());
        assert!(next.commits.iter().all(|c| c.hash != cursor));

        BranchService::checkout_branch(&runner, &client, "origin/feature/one", None, None)
            .await
            .expect("track remote");
        let branches = BranchService::list_branches(&runner, &client)
            .await
            .expect("branches");
        assert!(branches
            .iter()
            .any(|b| b.is_current && b.name == "feature/one"));

        BranchService::checkout_branch(&runner, &client, "main", None, None)
            .await
            .expect("back to main");
        BranchService::checkout_branch(&runner, &client, "origin/feature/one", None, None)
            .await
            .expect("switch existing local from remote name");
    }
}
