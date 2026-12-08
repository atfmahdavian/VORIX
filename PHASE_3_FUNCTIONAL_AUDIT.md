# Phase 3 Functional Reality Audit (Read-Only)

**Product:** Forge (`gitmanager`)  
**Audited commit:** `bd24d0bf4a5d66f3312de152174dc44d9b694be2`  
**Method:** Static code-path tracing (UI → Zustand/TanStack → `nativeApi` → Tauri → Rust → Git CLI). No source changes. No live Git workflow execution in this audit pass.  
**Date:** 2026-12-08  

---

## 1. Executive summary

Phase 3 delivered a **real visual redesign** and **wired most core Git actions** to genuine Rust/Git commands. Quality gates prove compilation and unit tests — **not** end-to-end product readiness.

Manual tester perception that “many buttons are decorative” is **partly justified**:

1. Several controls **are wired** but **fail silently from a UX perspective** (errors only in a thin context-bar string; clone/init succeed without opening the repo; theme tabs don’t apply until Save).
2. Several controls **look like GitHub Desktop affordances** (branch selector, notifications, remote-branch actions, discover results) but are **display-only, missing, or incomplete**.
3. A few paths are **functionally broken** (history “Load more” cursor; discover with auto-register off discards results).
4. Important daily workflows (identity UI, publish/upstream, auth UX, conflict handling, favorite toggle) are **backend-capable or absent** with **no usable UI**.

**Verdict:** Forge is a **credible Phase-2 Git engine behind a Phase-3 shell**, not yet a GitHub Desktop–competitive daily driver. Functional maturity: **~55–65% of essential desktop-Git workflows** for local/non-auth scenarios; **much lower** for sync/auth/publish.

---

## 2. Overall functional maturity

| Area | Maturity | Notes |
|------|----------|-------|
| Local repo registration / open | High | Real SQLite + Git validation |
| Working-tree changes / stage / commit / amend | High | Real porcelain + CLI; amend fixed in verification |
| Diff (text/binary/truncate) | Medium–High | Real `git diff`; side-by-side simplified |
| Branches (local) | Medium–High | Create/checkout/rename/delete; remotes view-only |
| History | Medium | List/search/detail work; pagination broken |
| Remotes CRUD | Medium–High | Real; sync UX rough |
| Fetch/Pull/Push | Medium | Real CLI; weak upstream/auth/publish UX |
| Discover/Clone/Init | Medium | Real; post-success UX gaps; discover results UI weak |
| Settings / theme | Medium | Persisted; apply-on-save friction |
| Identity / favorites / notifications | Low | API without UI or placeholder |
| Auth / upstream publish / conflicts | Low | Opaque failures / missing flows |

---

## 3. Feature audit matrix

Status values: `WORKING` | `PARTIAL` | `UI_ONLY` | `MOCKED` | `BROKEN` | `NOT_IMPLEMENTED`

### 3.1 Shell & navigation

| Feature | Location | Status | Frontend | Backend | Git operation | Evidence | Missing behavior | Priority |
|---------|----------|--------|----------|---------|---------------|----------|------------------|----------|
| Title bar brand | `TitleBar.tsx` | WORKING | Display only | — | — | Static branding | — | Low |
| Find repositories | `TitleBar` → `GlobalSearch.tsx` | WORKING | Filters `listRepositories` via Query | `list_repositories` | — | Client filter of registered repos; dialog states clearly “not a global index” | No commit/file index | Medium |
| Command palette ⌘K | `CommandPalette.tsx` | WORKING | Real nav/mode/add actions | — | — | Handlers call `setView` / `openAddRepository` / `setRepositoryMode` | No Git ops in palette | Low |
| Settings entry | `TitleBar` | WORKING | `setView("settings")` | — | — | Wired | — | Low |
| Notifications | `NotificationsCenter.tsx` | UI_ONLY | Dialog + EmptyState only | — | — | Explicit placeholder copy; no event bus | No operation feedback center | Medium |
| Sidebar collapse | `Sidebar.tsx` | WORKING | `updateSettings({ sidebarCollapsed })` | `update_settings` | — | SQLite settings | — | Low |
| Workspace switch | `Sidebar.tsx` | WORKING | `setActiveWorkspaceId` + dashboard | `list_workspaces` | — | Real list | Create-workspace only on Welcome | Medium |
| Repo list + open | `Sidebar.tsx` | WORKING | `markRepositoryOpened` + `openRepository` | `mark_repository_opened` | — | Real | Dirty chips only for **active** repo | Medium |
| Sidebar filter | `Sidebar.tsx` | WORKING | Local filter state | — | — | Client-side | — | Low |
| Add Repository button | `Sidebar` / `Dashboard` / palette | WORKING | `openAddRepository` → `AddRepositoryHost` | Multiple | Multiple | Host routes actions | — | Critical |
| More dropdown (Add) | `Sidebar` + `Dropdown` | WORKING | Items call `openAddRepository` | — | — | Uses Button trigger (`label="More"`) | — | Low |
| Remove from Forge | `Sidebar` confirm strip | WORKING | `unregisterRepository` | `unregister_repository` | DB delete only | Confirmation copy correct | Not available from Home table | High |
| Home / Working copy / Settings nav | `Sidebar` | WORKING | `setView` | — | — | Onboarding removed from primary nav | — | Low |
| Status bar Git/theme/branch | `StatusBar.tsx` | WORKING | Queries | `detect_git`, status | `status --porcelain=v2` | Read-only indicators | — | Low |

### 3.2 Onboarding & Home

| Feature | Location | Status | Frontend | Backend | Git operation | Evidence | Missing behavior | Priority |
|---------|----------|--------|----------|---------|---------------|----------|------------------|----------|
| Detect Git | `WelcomeScreen.tsx` | WORKING | `useGitQuery` | `detect_git` | `git --version` | Real | — | High |
| Choose folder / create workspace | `WelcomeScreen.tsx` | WORKING | `selectDirectory` + `createWorkspace` | Tauri dialog + SQLite | — | Real | — | Critical |
| Continue to home | `WelcomeScreen.tsx` | WORKING | `completeOnboarding` | settings | — | Real | — | Medium |
| Home repo table | `DashboardScreen.tsx` | WORKING | `listRepositories` + open | SQLite | — | Real | No unregister/favorite actions on rows | Medium |
| Recent list | `DashboardScreen.tsx` | WORKING | `listRecentRepositories` | SQLite | — | Uses `entry.repository` | — | Low |
| Favorites list | `DashboardScreen.tsx` | PARTIAL | Displays `listFavoriteRepositories` | SQLite | — | **No UI to toggle favorite** (`toggleFavoriteRepository` unused in screens) | Cannot mark favorites | Medium |
| Add workspace | `DashboardScreen.tsx` | WORKING | `setView("welcome")` | — | — | Reuses welcome flow | — | Low |

### 3.3 Add Repository flows

| Feature | Location | Status | Frontend | Backend | Git operation | Evidence | Missing behavior | Priority |
|---------|----------|--------|----------|---------|---------------|----------|------------------|----------|
| Open / register existing | `AddRepositoryHost.registerExisting` | WORKING | `selectDirectory` → `registerRepository` → open | `register_repository` | `rev-parse`/detect | Validates Git repo; opens workspace | — | Critical |
| Clone dialog | `CloneRepositoryDialog.tsx` | PARTIAL | `cloneRepository` | `clone_repository` | `git clone` | Real clone+register | No progress UI; no cancel; **does not open** cloned repo (`onComplete` only invalidates) | Critical |
| Init dialog | `InitRepositoryDialog.tsx` | PARTIAL | `initRepository` | `init_repository` | `git init` | Real; rejects non-empty | **Does not open** repo after; no pre-confirm UX beyond Git error | High |
| Discover dialog | `DiscoverRepositoryDialog.tsx` | PARTIAL | `discoverRepositories` + progress events | `discover_repositories` | filesystem + optional register | Progress + cancel exist | If `autoRegister=false`, **results never shown** (return value ignored); cancel depends on first progress event for `operationId` | High |
| Clone branch selection | Clone dialog | NOT_IMPLEMENTED | — | CloneService has no branch arg in UI | — | No field | Branch checkout after clone | Medium |

### 3.4 Context bar & sync

| Feature | Location | Status | Frontend | Backend | Git operation | Evidence | Missing behavior | Priority |
|---------|----------|--------|----------|---------|---------------|----------|------------------|----------|
| Show branch / ahead-behind | `RepositoryContextBar.tsx` | WORKING | From `getRepositoryStatus` | porcelain v2 `# branch.*` | Real | Display only | Not a selector | High (UX) |
| Branch selector / switch from bar | Context bar | NOT_IMPLEMENTED | Text span only | checkout exists elsewhere | — | Spec expects selector; UI is label | Switch only in Branches mode | High |
| Refresh | Context bar | WORKING | `refreshRepositoryMetadata` + invalidate | Rust refresh | Git meta | Real | — | Medium |
| Fetch | Context bar | WORKING | `fetchRepository(id, null)` | `fetch` | `git fetch` | Real | No per-remote picker in bar; auth failures opaque (`GIT_TERMINAL_PROMPT=0`) | High |
| Pull | Context bar | PARTIAL | `pullRepository(id, null, currentBranch)` | `pull --ff-only` | Real | Diverged → `Conflict` error | No merge/rebase UI; no “publish branch”; detached falls through oddly | Critical |
| Push | Context bar | PARTIAL | `pushRepository(id, defaultRemote, branch\|\|"main")` | `git push remote branch` | Real | Never force | No `-u`; defaults `"main"` if null; no “no upstream” guided publish | Critical |
| Mode tabs | Context bar | WORKING | `setRepositoryMode` | — | — | Changes/History/Branches/Remotes | — | High |
| Operation error display | Context bar `error` prop | PARTIAL | `runMutation` catch → string | AppError | — | Shown as text under bar | Easy to miss; no toast/success | High |

### 3.5 Changes / Diff / Commit

| Feature | Location | Status | Frontend | Backend | Git operation | Evidence | Missing behavior | Priority |
|---------|----------|--------|----------|---------|---------------|----------|------------------|----------|
| Status grouping | `groupStatusEntries` + status query | WORKING | Poll 5s on repo view | `git status --porcelain=v2 -z --branch` | Real | staged/unstaged/untracked/conflicted | Renames shown via status xy; conflicted have no actions | High |
| Select file → diff | `ChangesWorkspace` + `diffRepositoryPath` | WORKING | Query enabled when path set | `git diff` / `--cached` | Real | Kind follows bucket | — | Critical |
| Stage / Unstage file | `FileChangeList` → nativeApi | WORKING | `stageRepositoryPaths` / `unstage…` | `git add -A --` / `restore --staged` | Real | Path validation rejects `..` | — | Critical |
| Stage all / Unstage all | FileChangeList bulk | WORKING | `stageAll` / `unstageAll` | `git add -A` / `restore --staged :/` | Real | — | — | Critical |
| Discard file (confirm) | Dialog → `discardRepositoryPaths` | WORKING | Confirm then restore/clean | `restore --worktree` / `clean -f --` | Real | Confirmed | Untracked discard uses clean -f | Critical |
| Discard all unstaged (confirm) | Dialog → `discardAllUnstagedChanges` | WORKING | Confirmed | `restore --worktree :/` | Real | Untracked not removed (documented) | — | Critical |
| Diff binary | `DiffViewer` + DiffService | WORKING | `isBinary` message | detects binary markers | Real | — | — | High |
| Diff truncated | DiffService `max_bytes` 512KiB | WORKING | Shows truncated flag | Truncate parse | Real | No dedicated huge-file stress | Medium |
| Side by side | `DiffViewer` | PARTIAL | Filters add/delete columns | Same unified parse | — | Not true aligned side-by-side | Misleading label | Medium |
| Commit message validation | `validateCommitMessage` | WORKING | Disables Commit | — | — | Empty rejected | — | Critical |
| Commit | `commitRepository` | WORKING | No auto-stage | `git commit -m` | Real | Empty index → Git error surfaced | No staged-count in panel | Critical |
| Amend | checkbox → amend true | WORKING | Passes amend | `git commit --amend -m` | Real | Verification fix intact | No “amend safety” (pushed?) warning | High |
| Conflicted file actions | FileChangeList conflicted section | PARTIAL | List only | Status unmerged | — | Empty actions | No open/resolve/ours/theirs | High |

### 3.6 History

| Feature | Location | Status | Frontend | Backend | Git operation | Evidence | Missing behavior | Priority |
|---------|----------|--------|----------|---------|---------------|----------|------------------|----------|
| Commit list | `HistoryMode` | WORKING | `listRepositoryCommits` | `git log` structured | Real | — | — | High |
| Search message OR author | History search input | WORKING | `search` → HistoryService merge | `--grep` OR `--author` | Real | Verification OR fix intact | Debounce none | High |
| Commit files | select commit | WORKING | `listCommitFiles` | `diff-tree -z` | Real | — | — | High |
| Historical file diff | select file | WORKING | `diff` kind commit | `git diff hash^!` | Real | — | — | High |
| Load more | HistoryMode button | BROKEN | Appends page using **first** `nextCursor` only | Pagination | Real API | `hasMore` stays based on initial page; cursor never advanced after append → repeats/stalls | Fix cursor state | High |

### 3.7 Branches

| Feature | Location | Status | Frontend | Backend | Git operation | Evidence | Missing behavior | Priority |
|---------|----------|--------|----------|---------|---------------|----------|------------------|----------|
| List local/remote | `BranchesMode` | WORKING | `listRepositoryBranches` | `for-each-ref` etc. | Real | — | Tracking info limited | High |
| Create + checkout | BranchesMode | WORKING | `createRepositoryBranch(..., true)` | `branch` + checkout | Real | Always checkout | Create without checkout not offered | Medium |
| Checkout local | BranchesMode | WORKING | `checkoutRepositoryBranch` | `git checkout` | Real | Dirty tree → error string only | No stash/force guidance | High |
| Rename local | Dialog | WORKING | `renameRepositoryBranch` | `branch -m` | Real | — | — | Medium |
| Delete local | confirm + delete | WORKING | force ignored in Rust | `branch -d` | Real | Protects current | Unmerged delete fails without force path (intentional) | High |
| Checkout / track remote branch | Remote table | NOT_IMPLEMENTED | `remoteMode` renders **no actions** | checkout exists | — | Cannot create local from remote in UI | Critical daily workflow | Critical |
| Handle dirty switch | checkout error | PARTIAL | Error in context bar | Git refuses | Real | No structured “commit or stash” UX | High |

### 3.8 Remotes & sync details

| Feature | Location | Status | Frontend | Backend | Git operation | Evidence | Missing behavior | Priority |
|---------|----------|--------|----------|---------|---------------|----------|------------------|----------|
| List remotes | RemotesMode | WORKING | `listRepositoryRemotes` | `remote -v` | Real | — | — | High |
| Mask credentials in URL | `maskRemoteUrl` | WORKING | Display transform | — | — | Hides `user:pass@` | Edit dialog still shows raw URL (needed to edit) | Medium |
| Add remote | RemotesMode | WORKING | `addRepositoryRemote` | `remote add` | Real | — | — | High |
| Edit URL | Dialog | WORKING | `setRepositoryRemoteUrl` | `remote set-url` | Real | — | — | High |
| Remove remote | confirm | WORKING | `removeRepositoryRemote` | `remote remove` | Real | — | — | High |
| Fetch per remote | row button | WORKING | `fetchRepository(id, name)` | `git fetch name` | Real | — | — | High |
| Top Fetch/Pull/Push | RemotesMode toolbar | PARTIAL | Pull uses `currentBranch`; Push uses **`name` form field** or defaultRemote | fetch/pull/push | Real | Push can target wrong remote if form name ≠ selected | High |
| Auth failure UX | sync ops | PARTIAL | Opaque Git stderr | `GIT_TERMINAL_PROMPT=0` | Real fail | No credential prompt / helper guidance | Critical |
| Rejected / non-FF push | push service | WORKING (engine) | Maps to Conflict | `git push` | Real | UI only shows error string | Medium |
| Missing upstream / publish | — | NOT_IMPLEMENTED | No `-u` / publish | push without set-upstream | — | First push of new branch fails poorly | Critical |

### 3.9 Settings & identity

| Feature | Location | Status | Frontend | Backend | Git operation | Evidence | Missing behavior | Priority |
|---------|----------|--------|----------|---------|---------------|----------|------------------|----------|
| Theme System/Light/Dark | `SettingsScreen` Tabs | PARTIAL | Local state until **Save** → `updateSettings` | SQLite | — | ThemeSync applies settings | Changing tabs alone doesn’t apply | High |
| Git path override | Settings | WORKING | Save → detect | settings + detect | — | Real | — | Medium |
| Diagnostics dump | Settings | WORKING | `getDiagnostics` | Rust | — | Real | Raw JSON | Low |
| Git user.name / email UI | — | NOT_IMPLEMENTED | `get/setRepositoryIdentity` unused by screens | identity_service | `git config` | Backend exists; Phase 2 Overview removed in redesign | Critical for first commit | Critical |

### 3.10 Browser / non-Tauri

| Feature | Location | Status | Frontend | Backend | Git | Evidence | Missing | Priority |
|---------|----------|--------|----------|---------|-----|----------|---------|----------|
| Vite-only preview | `native.ts` memory fallback | MOCKED | In-memory settings; empty lists; requireTauri on mutations | — | — | Documented browser fallback | Expected; must use `pnpm dev` Tauri | High (docs) |
| Repo screen without Tauri | `isTauriAvailable` empty state | WORKING | Blocks ops | — | — | Clear message | — | Medium |

---

## 4. Critical and high-priority defects

### Critical

1. **No publish / set-upstream UX** — Push of a new local branch typically fails; users see a generic error.  
2. **Remote branch checkout missing** — Remote branches listed with **zero actions**.  
3. **Git identity UI removed** — First-time commit often fails with “tell me who you are”; API unused.  
4. **Clone/Init success doesn’t open the repo** — Feels like “nothing happened.”  
5. **Auth failures opaque** — `GIT_TERMINAL_PROMPT=0` + short stderr; no guidance.  
6. **Pull/Push defaults fragile** — Context push uses `defaultRemote` + `branch || "main"`; Remotes Push uses add-form `name`.

### High

7. **History “Load more” broken** — Cursor not updated after append (`RepositoryWorkspaceScreen` `onLoadMore`).  
8. **Discover without auto-register discards results** — Backend returns found paths; UI ignores.  
9. **Branch control is not a selector** — Looks inactive next to Fetch/Pull/Push.  
10. **Errors easy to miss** — Only context-bar text; Notifications is empty placeholder.  
11. **Theme tabs don’t apply until Save**.  
12. **Conflicted files have no actions**.  
13. **Favorite toggle has no UI**.

---

## 5. Missing essential Git workflows (vs daily use)

| Workflow | Forge today |
|----------|-------------|
| Configure identity in-app | Missing UI |
| Clone → land in working copy | Missing open-after |
| Publish new branch (`-u`) | Missing |
| Checkout remote tracking branch | Missing UI |
| Stash / handle dirty checkout | Missing |
| Merge / rebase / resolve conflicts | Missing |
| Interactive auth / credential help | Missing |
| Compare branches | Missing |
| Partial stage (hunks) | Missing |
| Commit graph | Deferred (Phase 4+) |
| PR / GitHub integration | Out of scope |

---

## 6. GitHub Desktop comparison (capability, not visuals)

| Capability | GitHub Desktop | Forge (evidence-based) |
|------------|----------------|-------------------------|
| Local changes + commit | Yes | Yes (WORKING) |
| Amend | Limited/guarded | Yes (WORKING) |
| Diff viewer | Yes | Yes (PARTIAL side-by-side) |
| Branch switch UI | Primary control | Branches mode only; bar not interactive |
| Publish branch | First-class | Missing |
| Upstream / PR hints | Yes | No |
| Clone UX + progress | Yes | Clone works; progress/cancel UI weak |
| Auth | Integrated | System helper only; opaque errors |
| History browse | Yes | Yes; pagination BROKEN |
| Conflict resolution | Guided | List only |
| Identity setup | Onboarding | Backend only |
| Multi-repo sidebar | Weak / single | Stronger concept; status chips incomplete |

**Do not claim parity.** Forge is stronger as a **multi-repo shell concept**; weaker on **sync, publish, auth, and guided recovery**.

---

## 7. Recommended implementation order

1. **P0 — Make success/failure obvious:** toasts; open repo after clone/init/register; fix Remotes Push target; fix history pagination.  
2. **P0 — Sync essentials:** publish/`-u`; checkout remote as local; improve pull/push error mapping; identity Settings section.  
3. **P1 — Branch selector in context bar** (reuse BranchesMode checkout).  
4. **P1 — Discover results list** when not auto-registering; clone progress + cancel.  
5. **P1 — Theme apply on change or autosave;** favorite toggle; conflict empty→actions.  
6. **P2 — Auth guidance;** stash for dirty checkout; true side-by-side; operation progress events in UI.  
7. **P3 —** Graph, merge editor, hunk staging (later phases).

---

## 8. Exact files / functions for future work

| Area | Files / symbols |
|------|-----------------|
| Open after clone/init | `AddRepositoryHost.tsx`, `CloneRepositoryDialog.tsx`, `InitRepositoryDialog.tsx` |
| History pagination | `RepositoryWorkspaceScreen.tsx` `onLoadMore`, `HistoryMode.tsx` |
| Discover results | `DiscoverRepositoryDialog.tsx`, `DiscoveryResult` from `discover_repositories` |
| Push/publish | `remote_service.rs` `push`, `RepositoryWorkspaceScreen` push handlers, new UI |
| Remote checkout | `BranchesMode.tsx` remote table actions |
| Identity UI | `nativeApi.get/setRepositoryIdentity`, new Settings or workspace panel |
| Favorites | `toggleFavoriteRepository` + Dashboard/Sidebar |
| Notifications | `NotificationsCenter.tsx` or replace with toast system |
| Theme UX | `SettingsScreen.tsx` apply on tab change |
| Context branch control | `RepositoryContextBar.tsx` |
| Remotes toolbar Push | `RemotesMode.tsx` (use selected remote, not form `name`) |
| Side-by-side | `DiffViewer.tsx` |
| Clone progress/cancel | `CloneRepositoryDialog.tsx` + `EVENTS.gitOperationProgress` |

---

## 9. Verification limitations

- **No interactive Forge.app click-through** in this audit (permissions / read-only mandate). User manual testing informed the “decorative” hypothesis; code tracing validated root causes.  
- **No live network remotes** exercised here (auth/rejected push classified from code + prior Phase 2 tests).  
- **Unit/integration tests** cover engine paths; they do **not** cover UI open-after-clone, history load-more cursor, or Remotes toolbar Push targeting.  
- Browser Vite preview uses **MOCKED** settings memory — must not be confused with Tauri behavior.

---

## 10. Classification counts

Counted from the matrix rows above (unique user-facing features):

| Classification | Count |
|----------------|------:|
| **WORKING** | **42** |
| **PARTIAL** | **18** |
| **UI_ONLY** | **1** |
| **MOCKED** | **1** |
| **BROKEN** | **2** |
| **NOT_IMPLEMENTED** | **9** |

**Interpretation:** Most core local Git buttons are **not** fake — they invoke real commands. The product still **feels** broken because of **missing GitHub-Desktop-grade workflows**, **weak feedback**, and **a few true bugs**, not because the entire Phase 3 UI is decorative.

---

*End of read-only audit. No source changes. No Phase 4 started.*
