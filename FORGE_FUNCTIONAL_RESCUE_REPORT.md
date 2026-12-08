# Forge functional rescue

**Date:** 2026-12-08  
**Method:** Current code was traced from UI handlers to Tauri commands and Rust Git calls. Previous audit notes were rechecked, not trusted. A real local Git repository was exercised through `BranchService`, `HistoryService`, and the existing Phase 2 workflow test. The desktop window was not click-tested for stage, commit, fetch, or push.

## What was actually broken or misleading

| UI element | Expected | Actual before this pass | Class | Fix |
|---|---|---|---|---|
| Delete branch / check out remote / remove remote | In-app confirmation | `window.confirm` | PARTIAL | Replaced with the existing dialog component |
| History after a refresh | First page only, then Load more | Extra pages stayed appended and could duplicate | BROKEN | Extra pages reset when the history query refetches |
| Load more failure | Error and no double fetch | Unhandled rejection, button stayed active | PARTIAL | Caught errors; button shows loading |
| Git auth, identity, dirty checkout, non-fast-forward | Recoverable explanation | Raw stderr only | PARTIAL | `explainGitFailure` keeps the Git text and adds the next step |
| Failed operations | Retry | Dismiss only | PARTIAL | Error feedback includes Retry, which re-runs the same call |
| Remote branch that already has a local branch | Switch to the local branch | `git switch --track` failed with “already exists” | BROKEN | Falls back to `git switch` of the local name |
| Conflicted file | A real next action | Listed with no action | PARTIAL | “Stage resolved” confirms, then runs the existing stage command |
| Command palette working-copy modes with no repo | Do nothing useful | Navigated to an empty workspace | PARTIAL | Those commands are omitted until a repository is open |
| Commit shortcut | Submit from the message field | Mouse only | PARTIAL | Cmd/Ctrl+Enter commits when the message is valid |
| Stage, commit, fetch, pull, push, clone, init | Real Git | Already wired to Rust | WORKING | Success text is specific. Success is still shown only after the command returns |

Core local Git (status, stage, unstage, discard, commit, amend, diff, branch create/rename/delete, remote add/edit/remove, fetch, pull, push, publish `-u`) was already connected. This pass did not replace those calls.

## Verified by execution

| Check | Result |
|---|---|
| `history_pagination_and_remote_checkout_use_real_git` | Passed. Real `git init`/`clone`/`commit`/`push`. Second history page does not repeat the cursor commit. `origin/feature/one` checks out, including when the local branch already exists |
| `phase2_git_workflow_local_remote_without_network` | Passed. Status, stage, commit, amend, diff, push, pull against a local bare remote |
| `cargo test --workspace` | Exit 0 |
| `cargo clippy --workspace --all-targets -- -D warnings` | Exit 0 |
| `cargo fmt --check` after `cargo fmt` | Clean |
| `pnpm typecheck` | Passed |
| `pnpm lint` | Passed |
| Desktop unit tests | 8 passed, including Git error explanations |
| `pnpm --filter @gitmanager/desktop build` | Passed |
| Playwright `tests/e2e/shell.spec.ts` | 3 passed. Shell only. No Git mutations |

## Not verified in the running UI

These paths are wired and covered by Rust tests or code inspection. They were not clicked in the Forge window:

- Stage, unstage, discard, commit, amend
- Diff of a real file
- Fetch, pull, push, publish against a remote the user can authenticate to
- Clone and init directory pickers
- Discover scan
- Settings identity save
- Conflict “Stage resolved” on an actual conflict

## Still incomplete

| Location | Current behavior | Why it remains | Kind |
|---|---|---|---|
| `DiffViewer` split mode | Two filtered columns, not an aligned dual pane | The parser is unified diff only | Frontend limitation |
| Fetch / pull / push auth | Explains the failure. Does not open a credential prompt | `GIT_TERMINAL_PROMPT=0` so Git cannot block the UI | External dependency (OS credential helper / SSH) |
| Dirty branch switch | Error tells the user to commit or discard. No stash | Stash is not implemented | Not implemented |
| Conflicts | User can stage the file after editing it. No ours/theirs editor | No merge UI | Not implemented |
| Hunk staging, commit graph, merge, rebase | Absent | Out of scope for this rescue | Not implemented |
| Sidebar dirty state | Only the open repository shows branch and “changes” | Status is queried for the active id | Frontend limitation |
| Browser preview at `:1420` | Settings and navigation work. Git mutations throw “requires the desktop runtime” | Intentional non-Tauri fallback | Not the desktop app |

Forge does not force-push. Nothing was pushed to GitHub. No commit was created.
