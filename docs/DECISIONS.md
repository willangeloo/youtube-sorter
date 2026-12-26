# Decisions log

Every choice the builder makes that the brief and contract don't settle. Newest last. The stack choice is an ADR in `docs/adr/`.

| # | Date (UTC) | Topic | Options considered | Chosen | Why | How to change later |
|---|---|---|---|---|---|---|
| 1 | 2026-12-23 | Telling Shorts apart | Feed link (`/shorts/<id>`); probing `/shorts/<id>` per video; `#shorts` in the title | Feed link | Checked on a real feed on 2026-12-23: Shorts entries link to `/shorts/`, others to `/watch`. No extra requests, no guessing | `src/core/feedParser.ts` |
| 2 | 2026-12-23 | Handle to channel id | Page's canonical link; `externalId` in page scripts; third-party service | Canonical link, then title from `og:title` | Checked on real `/@`, `/c/` and `/user/` pages. Public HTML, most stable of the three | `src/core/channelResolver.ts` |
| 3 | 2026-12-23 | EU consent page | Follow to consent.youtube.com; send the `SOCS=CAI` (reject) cookie | Send the cookie | Keeps every request on `www.youtube.com`; no tracking accepted | `src-tauri/src/youtube.rs` |
| 4 | 2026-12-23 | Refresh schedule | Manual; on launch; timer | Manual, plus the new channels right after they are added | Contract requires manual only; simplest and politest | Call `store.refresh()` on launch |
| 5 | 2026-12-23 | Retries | Retry with back-off; none | None; the next refresh tries again | Brief: no hammering on failure | `loadFeed` in `src/core/store.ts` |
| 6 | 2026-12-23 | Thumbnails | Feed URL (`i1…i4.ytimg.com`); built from the video id | `https://i.ytimg.com/vi/<id>/mqdefault.jpg` | One host to allow, 16:9, small, and imported backups cannot point anywhere else | `thumbnailUrl` in `src/core/model.ts` |
| 7 | 2026-12-23 | Title entities | Decode once (XML); decode twice | Once | Real feeds are escaped once; twice would corrupt a title that contains `&amp;` | `src/core/feedParser.ts` |
| 8 | 2026-12-23 | Selecting several categories | Multi-select; one at a time plus All | One at a time plus All | Brief: "one category at a time". Videos are de-duplicated by id in every view | `src/core/feed.ts` |
| 9 | 2026-12-23 | Shorts in Watch later | Hide; show | Show, with the badge | The user saved it on purpose; Y7 is about the feed | `src/core/feed.ts` |
| 10 | 2026-12-23 | Hide watched in Watch later | Apply; ignore | Apply, with its own toggle | Contract says per view | `src/core/feed.ts` |
| 11 | 2026-12-23 | Storage format | SQLite; JSON files | `data.json` (user data) and `cache.json` (feeds) | Small data, easy to back up, no dependency | `StoragePort` |
| 12 | 2026-12-23 | Interface tests | Simulated DOM components; real browser | Real browser (Playwright, installed Chrome) | Checks layout, focus and dialogs for real. Coverage report therefore covers `src/core` only | `playwright.config.ts` |
| 13 | 2026-12-23 | Automated accessibility library | axe-core (MPL-2.0); own checks | Own contrast and keyboard checks | Licence is outside the contract's list | Add as a dev dependency |
| 14 | 2026-12-23 | Second app window | Ignore; single-instance plugin | Single-instance plugin | Two running copies would overwrite each other's data | `src-tauri/src/lib.rs` |
| 15 | 2026-12-23 | MPL-2.0 packages | Drop Tauri; accept and list them | Accept `cssparser`, `cssparser-macros`, `dtoa-short`, `selectors`, `option-ext` (in Tauri) and `lightningcss` (in Vite, build only) | File-level copyleft, used unmodified, puts no condition on this app's own code. Still weaker than "permissive": N10 is met except for these, which Tauri cannot be built without | `scripts/check-licences.mjs` fails on anything new |
| 16 | 2026-12-23 | Browser features in the core | Own XML parser or library; `DOMParser` | `DOMParser` | Strict XML errors and correct entities for free. It exists in every web view, Android included; only `src/core/feedParser.ts` and `channelResolver.ts` use it | Replace those two functions |
| 17 | 2026-12-23 | Backup import and feeds | Load feeds of all channels; only new ones | Only channels that were not in the list | Same rule as adding; Refresh loads the rest | `importBackup` in `src/core/store.ts` |
| 18 | 2026-12-23 | First version | 0.1.0; 1.0.0 | 1.0.0 | The brief calls it v1 | `package.json` |
| 19 | 2026-12-25 | Release already created on the GitHub page | Fail; attach the installers to it | Attach, keeping the owner's title and text | It is the easiest way to make a tag, and the first release was made that way | `.github/workflows/release.yml` |
| 20 | 2026-12-26 | Version numbers (owner's decision, replaces 18) | Keep 1.0.0; 0.2.0 | 0.2.0. 1.0 or higher only when the owner feels confident to share the app, or explicitly says to release from beta | 1.0.0 came before the owner considered the app ready | `package.json`, `src-tauri/Cargo.toml`, both lockfiles |
| 21 | 2026-12-26 | Questions to the owner | Never ask (run 1); ask | Ask. The owner said so for v0.2.0 and later | Replaces the rule in `CLAUDE.md`, which was written for run 1 | `CLAUDE.md`, still to be changed by the owner |
| 22 | 2026-12-26 | v0.2.0 requirements | Edit the first contract; a second one | A second contract that lists what it changes | The first one is the record of run 1 | `docs/CONTRACT-v0.2.md` |
| 23 | 2026-12-26 | Owner's answers for v0.2.0 | See the contract | Tags are categories; search only the user's own channels; Home buttons combine; All and Uncategorised show channels and videos; cards or list; Watch later only in the 3-dots menu | Asked on 2026-12-26 | `docs/CONTRACT-v0.2.md` |
| 24 | 2026-12-26 | Where warnings go | Only on Home; on every page | One button at the top of every page | A failed save matters wherever it happens | `Warnings.tsx` |
| 25 | 2026-12-26 | Favourites after updating | All categories; none | None, with a hint on Home | The owner chooses them | `backup.ts` |
| 26 | 2026-12-26 | Age of a view's feeds | Newest load; oldest load | Oldest load among its channels, without failed ones | Never says a stale channel is fresh | `feed.ts` |
| 27 | 2026-12-26 | Likes | Leave out; `starRating` count in the feed | The feed's count | It is the only source without an API key. YouTube calls it a number of ratings | `feedParser.ts` |
| 28 | 2026-12-26 | Colours | Free choice; nine fixed ones | Nine fixed ones | Each is checked for readable white text | `model.ts`, `style.css` |
