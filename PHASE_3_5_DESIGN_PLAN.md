# Phase 3.5 Design Plan — Premium & Minimal

**Final direction:** Premium and minimal. Light and dark are equal. Density is balanced. Personality is calm, precise, and technical. Accent is a muted teal used for focus and selection, not decoration. Status always has a text label as well as color.

**Identity:** IBM Plex Sans + JetBrains Mono. Layered graphite surfaces (no pure black). Tight radii. Selection is a quiet wash (`--color-selection`), not a saturated mint fill.

The sections below are the original workflow analysis this pass still implements.

---

# Phase 3.5 Design Plan — Product Experience & UX Refinement

**Baseline:** `bd24d0b` (+ untracked `PHASE_3_FUNCTIONAL_AUDIT.md`)  
**Inputs:** Phase 3 UI, `PHASE_3_FUNCTIONAL_AUDIT.md`, design tokens, manual tester feedback  

---

## 1. Current UX problems

### Product feel
- Wired Git actions feel “dead” because success/failure feedback is weak (thin context-bar errors; no confirmation of completed ops).
- Clone/Init succeed without opening the working copy → users assume failure.
- Theme tabs change local state only until Save → feels broken.
- Notifications dialog is an empty placeholder while real feedback is needed.

### Workflow friction
- No in-app Git identity → first commits fail with opaque Git errors.
- No publish / set-upstream → new-branch push fails poorly.
- Remote branches listed with no checkout action.
- Context bar shows branch as text, not a control (expected selector).
- History “Load more” pagination is broken.
- Discover with auto-register off discards results.
- Remotes toolbar Push can target the wrong remote (uses add-form name).

### Visual / IA
- Density is improved vs Phase 1 marketing shell, but hierarchy still uneven across modes.
- Diff side-by-side label overpromises (filtered columns, not aligned dual pane).
- Commit panel lacks staged summary.
- Favorites are visible but not actionable.

---

## 2. Proposed information architecture

```
┌ TitleBar: Forge · Find · ⌘K · Settings ─────────────────────────┐
├ Sidebar ──────────────┬ ContextBar (repo · branch▾ · sync · modes) ┤
│ Workspace             │                                              │
│ [Add Repository ▾]    │  Changes | History | Branches | Remotes      │
│ Filter                │                                              │
│ Repo list             ├──────────────────────────────────────────────┤
│  · name               │  MODE CONTENT                                │
│  · branch/dirty chip  │  Changes: Files | Diff | Commit              │
│ Home / Settings       │  …                                           │
└───────────────────────┴──────────────────────────────────────────────┘
└ StatusBar: Git · theme · branch · clean/dirty · operation feedback ──┘
```

**Principles of IA**
- Sidebar = where am I (repos). Context bar = what can I do now. Center = work.
- Modes are peer tools, not separate apps.
- Destructive actions always confirm; sync actions always show outcome.

---

## 3. Design principles

1. **Desktop instrument, not website** — dense, quiet, no hero chrome.
2. **One accent, semantic Git colors** — teal for focus/selection; green/red/amber for Git states only.
3. **Feedback before decoration** — every mutation reports result in context.
4. **Shortest path for frequent ops** — stage/commit/sync/switch branch without hunting.
5. **Honesty** — never imply success before Rust confirms; never fake data.
6. **Both themes first-class** — same hierarchy, tuned contrast.
7. **Keyboard viable** — ⌘K, Escape, focus rings, commit shortcuts where safe.

**Palette direction:** Keep graphite + mint-teal as Forge identity; refine contrast (borders softer, elevated surfaces clearer, diff backgrounds calmer). Do not introduce a second brand system.

---

## 4. Component redesign vs refinement

| Component | Approach |
|-----------|----------|
| Design tokens | Refine values |
| Button / Tabs / Dialog / EmptyState | Refine |
| Toast / ActionFeedback | **New** (contextual, not generic spam) |
| Sidebar | Refine structure + favorite/unregister affordances |
| RepositoryContextBar | **Redesign** → interactive branch control |
| ChangesWorkspace / FileChangeList / Diff / Commit | Refine + staged summary |
| HistoryMode | Fix pagination + denser rows |
| BranchesMode | Add remote checkout actions |
| RemotesMode | Fix push target + clearer sync |
| Add Repository host/dialogs | Open-after-success + discover results |
| Settings | Theme instant apply + identity section |
| NotificationsCenter | Replace with ActionFeedback host or retire placeholder |

---

## 5. Interaction improvements

- **ActionFeedback:** transient success/error tied to last operation (Fetch succeeded, Push rejected, …).
- **Busy locking:** disable sync/mutation controls while `busy`.
- **Open after register/clone/init** when a repository id/path is known.
- **Publish branch:** `git push -u <remote> <branch>` when no upstream / explicit Publish.
- **Checkout remote:** `checkout` remote-tracking name (Git creates local tracking when possible).
- **Identity:** Settings fields → `setRepositoryIdentity` with repo-local default; optional global checkbox.
- **Theme:** applying preference immediately + persist.
- **Confirmations:** keep discard/delete/unregister; amend warning if upstream exists (soft).

---

## 6. Responsive layout

| Width | Behavior |
|-------|----------|
| ≥1200px | 3-pane Changes fully side-by-side |
| 900–1199 | Slightly narrower panes; mono truncates |
| <900 | Stack Changes panes vertically; context bar wraps; sidebar collapsible |

Minimum useful width ~800px; avoid horizontal page scroll.

---

## 7. Accessibility

- Visible focus rings (`--shadow-focus`).
- Dialogs Escape + labelled titles.
- Icon-only controls need `aria-label`.
- Status not by color alone (text chips: dirty/clean, ahead/behind).
- Prefer button text over glyph-only for primary actions.

---

## 8. Implementation order

1. Design tokens + ActionFeedback foundation + theme apply-on-change  
2. Application shell (context bar branch control, sidebar polish)  
3. Workflow P0 fixes (open-after, history cursor, discover results, remotes push, identity, publish, remote checkout)  
4. Core workspace polish (commit summary, diff headers, branches/remotes clarity)  
5. Performance pass (list keys, avoid redundant invalidation where safe)  
6. Quality gates + visual verification + `PHASE_3_5_REPORT.md`

**Out of scope for 3.5:** commit graph, merge conflict editor, OAuth, hunk staging, full search index, DB migrations, GitHub push.
