# Test plan

Every contract id and what proves it. Automated tests carry the id in their name. Nothing automated needs the internet.

- **unit**: `npm test` (Vitest, `tests/unit/`), against in-memory ports and synthetic fixtures
- **e2e**: `npm run e2e` (Playwright and Chrome, `tests/e2e/`), against the web build with synthetic fixtures
- **rust**: `cargo test` in `src-tauri/`
- **ci**: a step in GitHub Actions
- **check**: a recorded one-off check (result in `eval/RUN_LOG.md`)

| Id | Proof |
|---|---|
| Y-Y1-01 | unit: resolve and add by `/channel/UC…`; e2e: add by URL |
| Y-Y1-02 | unit: `/@handle`, `/c/`, `/user/` through fixture pages |
| Y-Y1-03 | unit: non-channel URLs, unknown channel, no network; e2e: message shown, nothing added |
| Y-Y1-04 | unit: Takeout CSV (quotes, BOM, localised header, duplicates, counts); e2e: file import report |
| Y-Y1-05 | unit: same channel by id, handle and CSV |
| Y-Y1-06 | unit: removal keeps Watch later; e2e: search, confirm, cancel |
| Y-Y2-01 | unit: create, rename, move, delete, name rules; e2e: same through the interface |
| Y-Y2-02 | unit: zero, one, several |
| Y-Y2-03 | unit: delete category, Uncategorised view |
| Y-Y2-04 | e2e: two clicks from the channel list |
| Y-Y3-01 | unit: order and views; e2e: category shows its videos |
| Y-Y3-02 | unit: same video in several feeds and categories |
| Y-Y3-03 | unit: time ago; e2e: thumbnail, title, channel, time |
| Y-Y3-04 | unit: at most 6 in flight, progress; e2e: progress visible |
| Y-Y3-05 | unit: 404, timeout, bad XML; e2e: error mark, old videos kept |
| Y-Y3-06 | unit: reopen offline; e2e: reload offline shows feed and time |
| Y-Y3-07 | **manual** (owner, Windows). Prepared by: ci smoke test of the installed Windows app; check: Linux build here |
| Y-Y3-08 | unit: parser; e2e: rendered titles, `dir="auto"` |
| Y-Y4-01 | unit: link port gets the URL; rust: only valid ids; e2e: click and Enter |
| Y-Y4-02 | unit: setting off and on |
| Y-Y5-01 | unit: toggle; e2e: one click |
| Y-Y5-02 | unit: kept after refresh, removal and reopen |
| Y-Y5-03 | unit: order; e2e: own view |
| Y-Y6-01 | unit: toggle, saved; e2e: checkbox |
| Y-Y6-02 | unit: default and per view; e2e: toggle in one view only |
| Y-Y7-01 | unit: hidden by default; e2e |
| Y-Y7-02 | unit: setting; e2e: badge |
| Y-Y8-01 | unit: export content and version |
| Y-Y8-02 | unit: round trip, refusals leave data unchanged; e2e: confirmation |
| Y-Y9-01 | unit: title and channel match; e2e: search box |
| Y-S-01 | unit: reopen; rust: file round trip; e2e: reload |
| Y-S-02 | unit: bad and unreadable files; rust: bad copy kept; e2e: notice |
| Y-S-03 | check: README |
| N1 | ci: Windows build job, shared by CI and the tag-triggered release; check: workflow run |
| N2 | ci: build fails above 20 MB |
| N3 | **manual** (owner). ci smoke test reports a value; `docs/MEASURING.md` |
| N4 | **manual** (owner). ci smoke test reports a value; `docs/MEASURING.md` |
| N5 | rust: host allow-list; unit: content security policy; e2e: hosts requested |
| N6 | check: review, dependency list; same tests as N5 |
| N7 | unit: colour contrast; e2e: keyboard-only path, focus ring, 360–1920 px, 125% and 150% scaling, confirmations |
| N8 | ci: lint forbids Tauri, interface and browser-window code in `src/core`; check: `docs/ARCHITECTURE.md` |
| N9 | ci: workflow runs on push and pull request |
| N10 | ci: lockfiles (`npm ci`, `cargo --locked`) and licence script |
| N11 | check: files and README sections |
| N12 | ci: lint forbids literal text in the interface |

## Interface names the e2e tests rely on

Texts come from `src/strings/en.ts`; tests import `t` instead of repeating them.

- **Navigation:** `navigation` "Views" with one `button` per view: All, each category, Uncategorised, Watch later, Channels, Categories, Settings. The current one has `aria-current="page"`. Below 760 px a "Menu" button (`aria-expanded`) shows and hides it. `main` starts with a level-1 heading naming the view.
- **Feed and Watch later:** `searchbox` "Search videos", `checkbox` "Hide watched", `button` "Refresh" (feed views only), "Last updated …", `progressbar` "Refreshing" with "n of m channels". Videos are `listitem`s of the `list` "Videos". Each has a `button` whose name is the video title (opens it), an `img` (empty alt), the channel title, the time ago, a "Short" badge if it is one, a `checkbox` "Watched: <title>" and a toggle `button` "Watch later: <title>" (`aria-pressed`). After 60 videos, a "Show more" button. An `alert` appears when channels failed.
- **Channels:** `textbox` "Channel URL", `button` "Add channel", file input labelled with the Takeout text, results in the `status` region, `searchbox` "Search channels", `list` "Channels". Each `listitem` has the title, the error text if its feed failed, a `button` "Categories: <title>" (`aria-expanded`) that shows one `checkbox` per category, and a `button` "Remove: <title>".
- **Categories:** `textbox` "New category", `button` "Create", `list` "Categories". Each `listitem` has buttons "Rename: <name>", "Move up: <name>", "Move down: <name>", "Delete: <name>". Rename shows a `textbox` "New name for <name>" with "Save" and "Cancel".
- **Settings:** the two checkboxes, `button` "Export backup", file input "Import backup", results in the `status` region.
- **Confirmations:** a modal `dialog` named by its question, with "Cancel" (focused first) and the confirm button. Notices are `alert`s with a "Dismiss" button.

The demo build keeps its files in `localStorage` under `youtube-sorter:data` and `youtube-sorter:cache` (bad copies: `youtube-sorter:<file>.bad`), reads YouTube through `/__yt/<path>` (served from `tests/fixtures/youtube`, overridable with `page.route`), and opens videos with `window.open`.

## v0.2.0 (`docs/CONTRACT-v0.2.md`)

| Id | Proof |
|---|---|
| V-R-01 | unit: `refresh(ids)` asks only for those; e2e: requests seen on Home with a favourite selected and on a category page |
| V-R-02 | unit: `refresh()`; e2e: Refresh all in Settings |
| V-R-03 | unit: overlapping refreshes of different sets |
| V-R-04 | unit: `lastUpdated` per view; e2e: line after refreshing one category |
| V-C-01 | e2e: tags in the channel line |
| V-C-02 | unit: `sortedCategories` order and filter; e2e: drop-down in the channel list and in the video menu |
| V-C-03 | unit: `setFavourite`; e2e: button appears and disappears on Home |
| V-C-04 | unit: default colour, change, contrast of every colour in `style.css`; e2e: tag, Home button and left bar |
| V-L-01, V-L-02 | e2e: order of the left bar; the switch |
| V-H-01 | e2e |
| V-H-02 | unit: union, once, order; e2e: two buttons |
| V-H-03 | unit: `findChannels`, `selectView`; e2e |
| V-H-04 | unit: default, per view; e2e |
| V-W-01, V-W-02 | e2e: number, name and reason, Show channel, gone after a good refresh |
| V-V-01 | unit: parser and `shortCount`; e2e: shown, left out when missing |
| V-V-02 | e2e: switch and reload |
| V-V-03 | e2e: every action, by mouse and keyboard, focus after closing |
| V-P-01 | unit: names and rules; e2e |
| V-P-02 | unit: after refresh, removal, reopen |
| V-P-03 | unit: order; e2e |
| V-S-01 | e2e: three choices, reload, system change |
| V-D-01 | unit: 1.0.0 files in `tests/fixtures/v1/` |
| V-D-02 | unit: round trip and backup; e2e: reload |

### Names agreed before the code

**Core**
- `feed.ts`: `viewChannels(data, view): Channel[]`; `findChannels(data, view, search): Channel[]` (empty search finds none; sorted by title); `lastUpdated(data, cache, view): string | null`, the oldest load time among the view's channels, leaving out failed ones unless all failed; `hidesWatched`, `selectView` as before. `ViewItem` has `views` and `likes`, and no `inWatchLater`. A saved video uses newer numbers from the feed cache when there are any. An unknown id or a category that no longer exists gives an empty view.
- `categories.ts`: `sortedCategories(data, filter = ''): Category[]`, alphabetical, ignoring case and accents.
- `playlists.ts`: `checkPlaylistName(data, name, ownId?)`; `playlistsWith(data, videoId): string[]` (ids; `'watchLater'` for Watch later).
- `shortCount.ts`: `shortCount(n, locale): string` (999, 1.2K, 3.4M).
- `AppStore`: `refresh(channelIds?)`; `setFavourite(id, on)`; `setCategoryColor(id, color)`; `createPlaylist(name, first?: ViewItem)`, `renamePlaylist(id, name)` (both return the problem or null); `deletePlaylist(id)`; `setInPlaylist(id, item, on)` with `'watchLater'` for Watch later, replacing `toggleWatchLater`; `setTheme`, `setLayout`. A new category gets `COLORS[number of categories % 9]` and is no favourite.
- Reading a version 1 file gives colours by position, no favourites, no playlists, hide watched off everywhere, theme `system`, layout `cards`, `views` and `likes` null, and `updated` = the old `lastUpdated` for feeds that did not fail (otherwise null).

**Interface** (role and accessible name; texts from `src/strings/en.ts`)
- Left bar: headings (level 2) Categories, Playlists, Channels; buttons with the names in `t.nav`. The page heading (level 1) is the name, except `t.headings`.
- Home: search box `t.feed.searchHome`; group `t.feed.favourites` with a button per favourite, `aria-pressed`; found channels are buttons in a list `t.feed.foundChannels`.
- Feed: group `t.feed.layout` with buttons Cards and List, `aria-pressed`. A video's menu button is `More: <title>`; the menu is a dialog named after the video's title, with a group Playlists (checkboxes Watch later and each playlist, text box New playlist, button Create), a group `t.menu.categories(channel)` and a Close button. Escape also closes it. Focus returns to the menu button, or to the video that took its place.
- Category drop-down: button `Categories: <channel>` opens a dialog with the same name, holding a search box `t.categories.filter`, a checkbox per category and Close. The group in the video menu has the same search box and checkboxes.
- Warnings: button `t.warnings.title(n)` with `aria-expanded`, opening a list with the same name. Warnings about the user's own data (damaged file, failed save) open it by themselves; channel warnings do not.
- Channels: group `t.tabs.label` with buttons Channels and Videos, `aria-pressed`; Channels first. Show channel opens All → Channels with the search box holding the channel's name.
- Categories page: checkbox-like button `Favourite: <name>` with `aria-pressed`. Playlists page: like the Categories page, without moving and favourites.
- Colours: `data-color="<color>"` on tags, Home buttons and left bar lines. Settings: a select per category, named after it, in a group `t.settings.categoryColors`; the theme is a select named Theme. The page's root has `data-theme="light"` or `"dark"`.
