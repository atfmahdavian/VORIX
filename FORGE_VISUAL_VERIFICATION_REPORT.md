# Forge visual verification

**Date:** 2026-12-08

## What was looked at

The Vite shell at `http://127.0.0.1:1420/` was opened in the browser earlier in this session, before the rescue fixes.

| Screen | Theme | What was visible |
|---|---|---|
| Welcome / empty workspace | Dark | Sidebar, Add Repository, filter, Home / Working copy / Settings, status line “Git missing · dark” |
| Settings | Light | Neutral background, pale selection on Settings, Appearance tabs, identity note, diagnostics as labels, status “light” |
| Settings | Dark | Layered graphite, muted selection, status “dark” |

Theme tabs changed the document theme immediately. The browser preview reports Git as missing because it is not the Tauri process. That message is accurate for that runtime.

A native `gitmanager-desktop` process was launched earlier. Computer Use could not capture its window: Accessibility and Screen Recording are not granted for Cursor. No native-window screenshot exists.

## What was not looked at

This rescue pass did not open Changes, Diff, History, Branches, or Remotes against a repository, in either theme. Those screens were not re-screenshotted after the dialog and feedback changes.

Playwright checked three shell behaviors (brand text, command palette, empty repository state). It does not judge visual quality and it does not run Git.

## Design state

The current UI uses the existing token file: IBM Plex Sans, JetBrains Mono, graphite surfaces, muted teal for focus and selection. Light and dark share the same components.

That is not a claim that the workspace matches Tower or Fork. The daily Git screens have not been visually accepted against a real repository.
