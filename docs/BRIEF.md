# YouTube Sorter: brief

Version 1.0 · 2026-12-23 · Status: **frozen for evaluation run 1** (changes go in a new version, never mid-run)

## 1. Problem

- Checking subscribed channels one by one takes too long, so people give up or get pulled into Shorts and recommendations.
- YouTube no longer offers channel folders.
- The recommendation feed buries the kind of video someone wants right now (study, chill, sports, games…).

## 2. What it is

A small desktop app where the user groups YouTube channels into their own categories and reads a clean feed of the latest videos for one category at a time. Clicking a video opens it on YouTube in the browser. The app never plays, downloads or modifies videos.

## 3. Who it is for

- People who follow many channels and want calmer, sorted viewing.
- The owner and a few friends who will install it and give feedback. They are not technical: installing and using it must need no explanation beyond the README.

## 4. Platforms

- **v1: desktop.** Windows 10/11 (x64) is the main target and must work. macOS and Linux builds are welcome if the chosen stack gives them cheaply.
- **Later: mobile** (Android first). Not built in v1, but v1 must not block it: see contract N8.

## 5. How it gets data (decided)

- **No YouTube API key, no Google sign-in** in v1.
- Videos come from each channel's public feed: `https://www.youtube.com/feeds/videos.xml?channel_id=<UC…>`, which lists about the 15 newest videos per channel. The app shows what the feeds give; it does not promise older videos.
- Channels are added by pasting a channel URL (`/@handle`, `/channel/UC…`, `/c/name`, `/user/name`) or by importing the `subscriptions.csv` file from a Google Takeout export of YouTube data.
- The app fetches politely: a limited number of requests at a time, no repeated hammering on failure.
- The feeds must load **in the installed app**, not only in tests or a dev server.

## 6. Features (v1)

Every feature has contract items in `docs/CONTRACT.md` (ids in brackets). Priorities use MoSCoW.

| # | Feature | Priority | Summary |
|---|---|---|---|
| Y1 | Channels | Must | Add by URL or Takeout CSV; list, search, remove; no duplicates |
| Y2 | Categories | Must | Create, rename, delete, reorder; a channel can be in several categories; "Uncategorised" view |
| Y3 | Feed | Must | Newest-first feed for one category or All; refresh; cached for offline; one bad channel doesn't break the feed |
| Y4 | Open on YouTube | Must | Click opens the video on YouTube in the default browser |
| Y5 | Watch later | Must | Save any video to a Watch later list that keeps it even after it leaves the feeds |
| Y6 | Watched | Must | Mark videos watched; hide watched videos (on by default) |
| Y7 | Shorts | Must | Hide Shorts (on by default), with a setting to show them |
| Y8 | Backup | Should | Export and import all data (channels, categories, lists, settings) as JSON |
| Y9 | Channel search box | Could | Filter the feed by text in title or channel name |

## 7. Constraints

- **Light and easy to install** (contract N1–N4): one small installer, no admin rights, fast start, low memory.
- **Private by design:** no account, no telemetry. The only network requests go to YouTube's public pages, feeds and thumbnail images.
- **Offline:** without internet the app opens and shows the last loaded feed with its "last updated" time.
- **Open source,** MIT licence, public repository. No personal data anywhere in the repo; tests and screenshots use synthetic channels and videos.
- **English UI in v1,** with all user-facing text in one place for a later pt-BR translation.
- Respect YouTube: link to videos on YouTube, show their titles and thumbnails, never download or re-host videos, never hide ads inside YouTube.

## 8. Non-goals (v1)

- YouTube Data API, OAuth, writing anything back to the user's YouTube account (subscriptions, Watch later on YouTube).
- Playing videos inside the app.
- Sync between devices, accounts, mobile apps (only "mobile-ready", N8).
- Auto-update, code signing (the README explains the Windows SmartScreen warning).

## 9. Decisions already made (do not re-open)

| Topic | Decision |
|---|---|
| Data source | Public channel feeds, no API key (section 5) |
| Adding channels | Channel URL or Takeout `subscriptions.csv` |
| Default filters | Shorts hidden, watched videos hidden |
| "Watched" | Set by the user (checkbox). Opening a video does not mark it watched unless the user turns on that setting (off by default) |
| Watch later | Stored in the app, with the video's title, channel, link, thumbnail and date, so it survives when the video leaves the feed |
| Storage | Local files or a local database on the device; the README says where |
| Licence | MIT |

## 10. Open choices left to the builder

Decide these yourself, record each in `docs/DECISIONS.md` (or an ADR for the stack), and don't ask:
- Technology stack and packaging, within the non-functional budgets (ADR-0001).
- How to tell Shorts from regular videos using public data.
- How to turn a `/@handle` URL into a channel id without an API key.
- Visual design, layout and app icon, within the UX rules in the contract (N7).
- Refresh schedule (manual refresh is required; automatic refresh is optional).
