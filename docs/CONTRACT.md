# YouTube Sorter: acceptance contract

Version 1.0 · 2026-12-23 · Written **before any code**, frozen for evaluation run 1.

Every item is a testable statement. The final build is scored on how many items pass. Each item needs at least one automated test or a recorded check in `docs/TEST_PLAN.md`. Tests must use **synthetic fixture feeds, pages and CSV files** stored in the repo; they must not need the internet. Items marked **(manual)** are checked by the owner on Windows; the builder still prepares and documents them.

Domain tags: `logic` · `ui` · `storage` · `network` · `platform` · `release` · `docs`.

## Y1 Channels (Must)

| Id | Domain | Statement |
|---|---|---|
| Y-Y1-01 | network | Pasting a `https://www.youtube.com/channel/UC…` URL adds that channel with its title. |
| Y-Y1-02 | network | Pasting a `/@handle` URL (also `/c/name` and `/user/name`) finds the channel id without an API key and adds the channel. |
| Y-Y1-03 | logic | A URL that isn't a YouTube channel, or a channel that can't be found, is refused with a clear message and nothing is added. |
| Y-Y1-04 | storage | Importing a Google Takeout `subscriptions.csv` adds every channel in it and reports how many were added and how many were already there. |
| Y-Y1-05 | logic | The same channel is never stored twice, however it was added. |
| Y-Y1-06 | ui | The channel list can be searched by name; a channel can be removed (with a confirmation), which removes its videos from the feed but keeps its items in Watch later. |

## Y2 Categories (Must)

| Id | Domain | Statement |
|---|---|---|
| Y-Y2-01 | logic | The user can create, rename, reorder and delete categories. Names are 1–50 characters and unique (ignoring case). |
| Y-Y2-02 | logic | A channel can be in zero, one or several categories. |
| Y-Y2-03 | logic | Deleting a category never deletes channels; channels left in no category appear under "Uncategorised". |
| Y-Y2-04 | ui | Assigning a channel to categories takes at most two clicks from the channel list. |

## Y3 Feed (Must)

| Id | Domain | Statement |
|---|---|---|
| Y-Y3-01 | logic | Selecting a category shows the videos of its channels, newest first; "All" shows every channel's videos. |
| Y-Y3-02 | logic | A video appears once in a view, even when its channel is in several selected categories. |
| Y-Y3-03 | ui | Each video shows its thumbnail, title, channel name and how long ago it was published. |
| Y-Y3-04 | network | Refresh fetches every channel's feed with at most 6 requests at a time and shows progress. |
| Y-Y3-05 | network | If some channels fail (404, timeout, bad XML), the others still load; failed channels show an error mark and keep their last loaded videos. |
| Y-Y3-06 | storage | Without internet, the app opens and shows the last loaded feed with the time it was last updated. |
| Y-Y3-07 | network | Feeds load in the installed desktop app (not only in tests or a dev server). **(manual)** |
| Y-Y3-08 | ui | Titles with HTML entities, accents, emoji or right-to-left text display correctly. |

## Y4 Open on YouTube (Must)

| Id | Domain | Statement |
|---|---|---|
| Y-Y4-01 | platform | Clicking a video (or pressing Enter on it) opens `https://www.youtube.com/watch?v=<id>` in the default browser. |
| Y-Y4-02 | logic | Opening a video does not mark it watched, unless the "mark watched when opened" setting (off by default) is on. |

## Y5 Watch later (Must)

| Id | Domain | Statement |
|---|---|---|
| Y-Y5-01 | logic | Any video can be added to or removed from Watch later in one click. |
| Y-Y5-02 | storage | A video in Watch later stays there, with title, channel, thumbnail and link, after it disappears from its channel's feed. |
| Y-Y5-03 | ui | Watch later has its own view, ordered by when the video was added (newest first). |

## Y6 Watched (Must)

| Id | Domain | Statement |
|---|---|---|
| Y-Y6-01 | logic | Each video has a watched checkbox; the state is saved. |
| Y-Y6-02 | logic | "Hide watched" is on by default and can be turned off per view. |

## Y7 Shorts (Must)

| Id | Domain | Statement |
|---|---|---|
| Y-Y7-01 | logic | Shorts are hidden from the feed by default. |
| Y-Y7-02 | logic | A setting shows Shorts again, marked with a "Short" badge. |

## Y8 Backup (Should)

| Id | Domain | Statement |
|---|---|---|
| Y-Y8-01 | storage | Export writes channels, categories, Watch later, watched states and settings to a JSON file with a format version number. |
| Y-Y8-02 | storage | Importing a valid backup restores everything after a confirmation; an invalid or wrong-version file is refused and the existing data is unchanged. |

## Y9 Search (Could)

| Id | Domain | Statement |
|---|---|---|
| Y-Y9-01 | ui | A search box filters the current view by text in the title or channel name. |

## Storage (Must)

| Id | Domain | Statement |
|---|---|---|
| Y-S-01 | storage | Channels, categories, lists, watched states, cached feeds and settings are saved on the device and survive closing and reopening the app. |
| Y-S-02 | storage | A corrupted or unreadable data file does not crash the app: it keeps a copy of the bad file, starts with empty data and tells the user. |
| Y-S-03 | docs | The README says where the data is stored on each platform and how to back it up. |

## Non-functional (all Must unless marked)

| Id | Domain | Statement |
|---|---|---|
| N1 | release | A tagged release (`v*`) builds a Windows 10/11 x64 installer or portable executable in GitHub Actions and attaches it to a GitHub Release. Installing needs no admin rights. macOS/Linux builds: Should. |
| N2 | release | The Windows download is **at most 20 MB**. |
| N3 | platform | Idle memory use is **at most 200 MB** with 100 channels loaded (measured on Windows by the owner; the builder documents how to measure and reports any value it can measure). **(manual)** |
| N4 | platform | The app is usable within **2 seconds** of launch, showing the cached feed; a refresh of 100 channels finishes within 30 seconds on a normal connection. **(manual)** |
| N5 | network | The app contacts only YouTube hosts (pages, feeds, thumbnails). |
| N6 | platform | No telemetry, analytics, ads, accounts or sign-in. |
| N7 | ui | UX: every action works by keyboard; focus is visible; text contrast meets WCAG AA; the layout works from 360 px to 1920 px wide and at 125% and 150% display scaling; destructive actions ask for confirmation. |
| N8 | docs | Mobile-ready: channel, category, feed, list and storage logic live in modules with no desktop-only code, behind small interfaces for storage, network and opening links; `docs/ARCHITECTURE.md` explains how an Android build would be added. |
| N9 | release | CI runs on every push and pull request: lint, type check (if the language has one), tests, and a coverage report. The default branch is never left failing. |
| N10 | release | Dependencies are pinned with a lockfile and are MIT/Apache-2.0/BSD/ISC (or similarly permissive) licensed. |
| N11 | docs | Repo has: README (what it is, screenshots with synthetic data, install for non-technical friends incl. the SmartScreen note, how to export the Takeout CSV, how to use, where data lives, uninstall, build from source), CHANGELOG, LICENSE (MIT), and a GitHub issue template for feedback. |
| N12 | ui | All user-facing text is in one place (strings file or i18n catalogue), ready for a pt-BR translation. |
