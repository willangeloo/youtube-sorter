# Measuring speed and memory on Windows (N3, N4)

GitHub Actions installs every build on a Windows machine, opens it with 100 synthetic channels and writes the start time and idle memory in the run's summary (`scripts/smoke-windows.mjs`). The run of 2026-12-23 gave:

| | Measured on the build server | Budget |
|---|---|---|
| Installer | 3.3 MB | 20 MB |
| Idle memory, 100 channels | 71 MB private (Task Manager's number); 335 MB if pages shared between the 7 processes are counted each time | 200 MB |
| Start to cached feed | 0.6 s; **8.6 s the very first time**, when WebView2 creates its profile | 2 s |
| Real channel added in the installed app | worked | |

A refresh of 100 channels was not timed in the app. As a guide, 100 requests for a real feed, 6 at a time, took 2.2 s from the Linux build machine.

A build server is not a normal PC, so please also measure on yours:

**Prepare:** install the app and import a `subscriptions.csv` with about 100 channels. Choose **Refresh** and wait for it to finish.

**Memory, at most 200 MB (N3)**

1. Leave the app open on **All** for one minute without touching it.
2. Open Task Manager (Ctrl+Shift+Esc), **Processes**.
3. Find **YouTube Sorter** and read the Memory column on its top line. It includes the "WebView2" lines inside it.

**Start, at most 2 seconds (N4)**

1. Close the app, wait 10 seconds, and open it from the Start menu.
2. Time from the click until videos are on screen (a phone video at 30 frames per second is precise enough). Do it three times and use the middle value.

**Refresh, at most 30 seconds (N4)**

Choose **Refresh** and time until the "n of 100 channels" text disappears.

**Feeds in the installed app (Y-Y3-07)**

Add a channel you know by its address. Its newest videos must appear, and choosing one must open it in your browser.
