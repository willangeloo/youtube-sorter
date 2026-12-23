# ADR-0001: Technology stack

Status: accepted · 2026-12-23

## Context

The contract sets hard budgets: Windows download ≤ 20 MB (N2), no admin rights (N1), idle memory ≤ 200 MB with 100 channels (N3), usable within 2 s (N4), only YouTube hosts contacted (N5), and logic that an Android build can reuse (N8). YouTube feeds send no CORS headers, so a web view cannot fetch them itself: requests must go through native code (Y-Y3-07).

## Options

Sizes and memory below are expectations from general knowledge of each toolkit, except where the "Measured" section says otherwise.

| | Tauri 2 (Rust + system web view) | Electron | Wails 2 (Go + system web view) | .NET (WPF / WinUI) |
|---|---|---|---|---|
| Download (≤ 20 MB) | A few MB | ~80 MB or more: **fails N2** | ~5–10 MB | ~60 MB self-contained: **fails N2**; small only if the user installs a runtime |
| Memory (≤ 200 MB) | Shares the system WebView2 | Own Chromium; at risk | Same as Tauri | Good |
| Start (≤ 2 s) | Good | Fair | Good | Good |
| Per-user installer | NSIS `currentUser` built in | Yes | NSIS, needs custom script for per-user | Extra tooling |
| Android later (N8) | Supported target, same UI and core | No | No | Different UI |
| macOS / Linux | Yes | Yes | Yes | No |

## Decision

**Tauri 2**, with **TypeScript + Preact + Vite** for the interface and logic.

- `src/core/`: all logic, in TypeScript, without Tauri or desktop code.
- `src-tauri/`: a thin Rust shell: load/save two files, fetch a YouTube URL, open a video, save an export.
- Preact (a few kB) because the interface is a handful of lists and forms.
- TypeScript 6.0, not 7: `typescript-eslint` 8.77 supports `<6.1.0`.
- Tests: Vitest (core), Playwright with an installed Chrome (interface), `cargo test` (shell).

## Consequences

- Windows needs the WebView2 runtime. Windows 11 and updated Windows 10 have it; the installer embeds Microsoft's small bootstrapper for the rest.
- The Windows build cannot be produced here; GitHub Actions does it (N1).
- Two languages. The Rust part stays small and holds no product logic.
- Rendering engines differ (WebView2, WebKitGTK), so the interface uses only widely supported features.
- MPL-2.0 crates come with Tauri's dependency tree. See `docs/DECISIONS.md`.
