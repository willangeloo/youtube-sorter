# Architecture

```
src/core/       all logic: channels, categories, feeds, playlists, backup, saving
src/ui/         the interface (Preact); reads the store, calls its methods
src/strings/    every text the user sees
src/platform/   the four ports, once per platform (tauri.ts, demo.ts)
src-tauri/      the desktop shell (Rust): files, YouTube requests, opening links, saving an export
```

## How it works

`AppStore` (`src/core/store.ts`) holds the whole state. The interface calls its methods and re-renders when it changes. Every change is saved at once through the storage port, one write at a time.

A refresh asks for the feeds of the channels it is given, or of all, at most 6 requests at a time (`limit.ts`), with no retries. A channel that fails keeps its old videos and gets a reason. Views are computed from the data and the cached feeds each time (`feed.ts`), so nothing can get out of step.

The saved files have a `formatVersion`. `backup.ts` turns version 1 (app 1.0.0) into the current one while reading, for the data, the feed cache and backups. A new version needs a step there.

Menus that open from a button (`Panel.tsx`) belong to the page, not to the row, because the row can leave the list while its menu is open.

## Ports

The core reaches the device only through the small interfaces in `src/core/ports.ts`:

| Port | Job | Desktop |
|---|---|---|
| `HttpPort` | get a YouTube page or feed as text | `youtube_get`, which refuses any host but `www.youtube.com` |
| `StoragePort` | read and replace two files, keep a copy of a bad one | `read_file`, `write_file`, `keep_bad_copy` |
| `LinkPort` | open a video | `open_video`, which accepts only video addresses |
| `ExportPort` | save a backup where the user chooses | `save_export` |

ESLint stops `src/core` from importing Tauri, the interface or the strings, and from using `window`, `document`, `fetch` or `localStorage`. The core does use `DOMParser`, `Intl` and `crypto.randomUUID`, which every web view has.

## Network

Two places can reach the internet: `src-tauri/src/youtube.rs` (pages and feeds) and the thumbnails, which the content security policy in `tauri.conf.json` limits to `i.ytimg.com`. WebView2's own background services are switched off with browser arguments in the same file.

## Adding an Android build

Tauri 2 builds Android apps from the same project, so the core, interface and strings stay as they are. Steps:

1. Install Android Studio and the Rust Android targets, then run `npx tauri android init`.
2. `src-tauri/src/lib.rs` already has the mobile entry point, and the single-instance plugin is desktop only.
3. **Storage:** `app_data_dir` gives the app's private folder on Android. No change expected.
4. **Links:** `tauri-plugin-opener` opens the address with an Android intent, which starts the YouTube app or a browser.
5. **Network:** `reqwest` uses `native-tls`, which needs OpenSSL on Android. Switch to its `rustls` feature for that target.
6. **Export:** the save dialog returns a `content://` address on Android, and `save_export` expects a file path. Write it through `tauri-plugin-fs`, or use the share sheet.
7. **Interface:** it already works at 360 px and with touch. Check the back button and the system font size.

None of this has been tried yet. With another toolkit, reuse `src/core` and write the four ports; without a web view, also replace the two `DOMParser` uses (`feedParser.ts`, `channelResolver.ts`).
