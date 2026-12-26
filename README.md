# YouTube Sorter

A small desktop app that sorts your YouTube channels into your own categories and shows a clean feed for each one. Clicking a video opens it on YouTube in your browser.

- No account, no Google sign-in, no tracking. The app talks only to YouTube.
- Shorts are hidden, unless you want them. Videos you have watched can be hidden too.
- Watch later and your own playlists keep videos after they leave the feeds.
- Works offline with the last feed it loaded.

![Home, with one favourite category chosen](docs/screenshots/feed.png)

| Choosing categories for a channel | Dark, narrow window |
|---|---|
| ![Channels page](docs/screenshots/channels.png) | ![Narrow window in dark mode](docs/screenshots/narrow-dark.png) |

*The channels and videos in these pictures are made up.*

## Install

### Windows 10 or 11

1. Open the [latest release](../../releases/latest) and under **Assets** download the file that ends in `-setup.exe`. If the browser says the file isn't commonly downloaded, choose **Keep** (in Edge: the **…** next to the file, **Keep**, then **Keep anyway**).
2. Open the file. Windows may show a blue box saying **"Windows protected your PC"**. This is because the app has no paid signature, not because something was found in it. Choose **More info**, then **Run anyway**.
3. Follow the installer. It needs no administrator password.
4. Open **YouTube Sorter** from the Start menu.

If your PC does not have Microsoft's WebView2 (Windows 11 and updated Windows 10 do), the installer gets it from Microsoft for you.

### macOS and Linux

These builds are extras and are not tested on real computers.

- **macOS (Apple silicon):** open the `.dmg` and drag the app to Applications. The first time, macOS blocks it: go to System Settings → Privacy & Security and choose **Open Anyway**.
- **Linux:** install the `.deb`, or make the `.AppImage` executable and open it.

## Use

### 1. Add your channels

**All your subscriptions at once**

1. Go to [takeout.google.com](https://takeout.google.com) and sign in.
2. Choose **Deselect all**, then tick only **YouTube and YouTube Music**.
3. Choose **All YouTube data included**, **Deselect all**, and tick only **subscriptions**.
4. Choose **Next step**, then **Create export**. Google sends you an email when it is ready, usually within minutes.
5. Download the `.zip`, right-click it and choose **Extract All**. Inside, find `subscriptions.csv` (in the folders `Takeout`, `YouTube and YouTube Music`, `subscriptions`).
6. In the app, open **All** under Channels, choose **Import from Google Takeout** and pick that file.

**One channel**

Open **All** under Channels, paste the channel's address (for example `https://www.youtube.com/@name`) and choose **Add channel**.

### 2. Make categories

Open **Manage categories** and create some, such as Study or Chill. Then open **All** under Channels, choose **Categories** next to a channel and tick the ones it belongs to. Type in the box at the top to find a category quickly. A channel can be in several. Channels without any are under **Uncategorised**.

Mark the ones you use most as **Favourite**: they become buttons on Home. Their colours are in **Settings**.

### 3. Read your feed

**Home** shows every channel, or only the favourite categories you select there; you can select several. You can also pick one category on the left (in a narrow window, choose **Menu** first).

**Refresh** gets the newest videos of the channels you are looking at. **Settings → Refresh all** does it for every channel. The app refreshes by itself only the channels you have just added.

- Choose a video to open it on YouTube.
- Tick **Watched** when you have seen it. Tick **Hide watched** at the top to hide those videos; each view remembers its own choice.
- The three dots on a video put it in **Watch later** or a playlist, or set the categories of its channel. Playlists exist only in this app, not on YouTube.
- **Cards** and **List** change how videos are laid out.
- If a channel could not be refreshed, a warning appears at the top. Open it to see which channel and why.
- Settings has Shorts, marking videos as watched when you open them, and the light or dark theme.

YouTube gives the app about the 15 newest videos of each channel, so older ones do not appear.

## Your data

Everything stays on your computer, in two files: `data.json` (channels, categories, playlists, Watch later, watched videos, settings) and `cache.json` (the last feeds loaded).

| System | Folder |
|---|---|
| Windows | `%APPDATA%\io.github.youtube-sorter` (paste this in the File Explorer address bar) |
| macOS | `~/Library/Application Support/io.github.youtube-sorter` |
| Linux | `~/.local/share/io.github.youtube-sorter` |

**Back up:** open **Settings** and choose **Export backup**. To restore, or to move to another computer, choose **Import backup** there. You can also copy `data.json` while the app is closed; to restore that copy, close the app and put the file back in the same folder.

On Windows, the web view that draws the app keeps its own cache in `%LOCALAPPDATA%\io.github.youtube-sorter`. It holds nothing you need to back up.

If `data.json` is ever damaged, the app keeps it as `data.bad-<number>.json` in the same folder, starts empty and tells you. A damaged `cache.json` is kept the same way, and **Refresh** loads the videos again.

## Uninstall

- **Windows:** Settings → Apps → Installed apps → YouTube Sorter → Uninstall. Tick **Delete the application data** to remove your data too.
- **macOS:** move the app to the Bin. **Linux:** `sudo apt remove you-tube-sorter`, or delete the `.AppImage`.
- On macOS and Linux, delete the folder above to remove your data.

## Feedback

[Open an issue](../../issues/new?template=feedback.md) and tell us what works and what doesn't.

## Build from source

You need [Node.js](https://nodejs.org) 22.22 or newer. For the desktop app you also need [Rust](https://rustup.rs) and [Tauri's system packages](https://v2.tauri.app/start/prerequisites/).

```bash
npm ci
```

Run the interface in a browser at http://localhost:1420, with made-up channels (`@study`, `@sport`, `@games`, `@world`, `@cook`, `@train`, and `tests/fixtures/subscriptions.csv`):

```bash
npm run dev
```

Run, or build, the desktop app:

```bash
npm run app:dev
```

```bash
npm run app:build
```

Checks:

```bash
npm run lint && npm run typecheck && npm test && npm run e2e
```

```bash
cargo test --manifest-path src-tauri/Cargo.toml
```

The interface tests need Chrome. Set `CHROME_PATH` if it is not in the usual place.

**Release:** set the version in `package.json` and `src-tauri/Cargo.toml`, run `npm install` and `cargo check --manifest-path src-tauri/Cargo.toml` so both lockfiles follow, add it to `CHANGELOG.md`, commit, then push a tag such as `v0.2.0`, or create a release with that tag on the GitHub page. GitHub Actions builds the installers and attaches them to the release, which takes about 10 minutes, or longer when GitHub is busy. If any are missing, open **Actions → Release → Run workflow**.

More: [architecture](docs/ARCHITECTURE.md) · [measuring speed and memory](docs/MEASURING.md) · [decisions](docs/DECISIONS.md) · [test plan](docs/TEST_PLAN.md)

This app was built by an AI coding agent from a written [brief](docs/BRIEF.md) and contracts ([first](docs/CONTRACT.md), [v0.2](docs/CONTRACT-v0.2.md)), as part of an experiment.

## Licence

MIT, see [LICENSE](LICENSE). YouTube is a trademark of Google LLC. This app is not affiliated with YouTube or Google.
