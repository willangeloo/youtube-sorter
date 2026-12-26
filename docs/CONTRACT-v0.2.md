# YouTube Sorter: acceptance contract for v0.2.0 (beta)

2026-12-26 · Written before the code, from the owner's v0.2 notes and answers. `docs/CONTRACT.md` still applies, except where the last section here says otherwise. Same rules: every item is testable, tests are synthetic and need no internet.

## Words

- **Category:** the only kind of label. Shown as a coloured tag. There are no separate tags.
- **Playlist:** a list of videos the user makes in this app. Nothing is sent to YouTube. **Watch later** is a built-in playlist that cannot be renamed or deleted.
- **View:** any page that shows videos.

## Refresh

| Id | Domain | Statement |
|---|---|---|
| V-R-01 | network | Refresh in a view requests only the feeds of that view's channels. On Home with categories selected, those are the channels in any selected category; with none selected, every channel. |
| V-R-02 | network | Settings has **Refresh all**, which requests every channel's feed. |
| V-R-03 | network | While a refresh runs, another one never requests a channel that is loading or was already loaded in that run. |
| V-R-04 | logic | "Last updated" is right for the view shown: refreshing one category does not make other channels look fresh. |

## Categories

| Id | Domain | Statement |
|---|---|---|
| V-C-01 | ui | Each line in the channel list shows the channel's categories as coloured tags. |
| V-C-02 | ui | Categories are always chosen from a drop-down that lists all of them in alphabetical order, with a text box on top that filters the list while typing (ignoring case and accents). Several can be ticked. |
| V-C-03 | ui | A category can be marked as a favourite, and unmarked. Favourites are the buttons on Home. |
| V-C-04 | ui | Each category has a colour, chosen in Settings. It is used on its tags, its Home button and its line in the left bar when selected. Text on it keeps a contrast of at least 4.5:1. |

## Left bar

| Id | Domain | Statement |
|---|---|---|
| V-L-01 | ui | The left bar has, in this order: Home; Categories (every category, and a page to manage them); Playlists (Watch later, the user's playlists, and a page to manage them); Channels (All, Uncategorised); Settings. |
| V-L-02 | ui | Channels → All and Uncategorised each switch between **Channels** (the list to manage) and **Videos** (their feed). |

## Home

| Id | Domain | Statement |
|---|---|---|
| V-H-01 | ui | The app opens on Home. It has a search box, favourite category buttons, Hide watched and Refresh on the right, and the feed. |
| V-H-02 | logic | Favourite buttons can be combined: the feed shows videos of channels in any selected category, each once, newest first. None selected shows every channel. |
| V-H-03 | logic | Search finds the user's channels by name and their loaded videos by title or channel name, only within the selected categories. |
| V-H-04 | logic | Hide watched is off by default in every view and is remembered per view. |

## Warnings

| Id | Domain | Statement |
|---|---|---|
| V-W-01 | ui | Every warning is shown in one place at the top of the page, with the number of warnings. It is not shown when there are none. |
| V-W-02 | ui | A channel that could not be refreshed is named, with the reason, and one click shows that channel in the channel list. |

## Videos

| Id | Domain | Statement |
|---|---|---|
| V-V-01 | logic | Each video shows title, channel name, time since publication, views and likes, a Watched box and a 3-dots button. Views or likes that YouTube does not give are left out, never shown as 0. |
| V-V-02 | ui | Videos can be shown as cards or as a compact list. The choice is remembered. |
| V-V-03 | ui | The 3-dots button opens a menu to put the video in Watch later or any playlist, to make a new playlist with it, and to set the categories of its channel. |

## Playlists

| Id | Domain | Statement |
|---|---|---|
| V-P-01 | logic | The user can create, rename and delete playlists (deleting asks first). Names are 1–50 characters and unique, ignoring case; "Watch later" is taken. |
| V-P-02 | storage | A video in a playlist stays there, with title, channel, thumbnail and link, after it leaves its channel's feed or its channel is removed. |
| V-P-03 | ui | Each playlist has its own view, last added first. |

## Settings

| Id | Domain | Statement |
|---|---|---|
| V-S-01 | ui | The theme can be Light, Dark or Same as system (the default). It applies at once and is remembered. |

## Data

| Id | Domain | Statement |
|---|---|---|
| V-D-01 | storage | Data, saved feeds and backups made by 1.0.0 are read without losing channels, categories, Watch later, watched marks or the two old settings. |
| V-D-02 | storage | Playlists, favourites, colours, theme and layout survive a restart and are part of the backup. |

## Changes to `docs/CONTRACT.md`

| Old item | Now |
|---|---|
| Y-Y2-04 | Still at most two clicks: open the drop-down, tick. |
| Y-Y3-01 | "All" is Home with nothing selected, and Channels → All → Videos. |
| Y-Y3-04 | Refresh covers the view's channels (V-R-01). At most 6 requests at a time still holds. |
| Y-Y3-05 | The error is shown as V-W-02 as well as in the channel list. |
| Y-Y5-01 | Two clicks, through the 3-dots menu (owner's choice). |
| Y-Y6-02 | Hide watched is off by default (V-H-04). |

All non-functional items (N1 to N12) stay, including keyboard use, 360 to 1920 px, confirmations and the budgets.

## Not in this version

The owner's notes place a UX pass in v0.3 and a mobile version in v0.4. Also out: searching all of YouTube, Google sign-in, free tags, code signing.
