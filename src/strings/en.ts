// Every text the user can see. To translate, copy this file (for example to pt-BR.ts), translate the
// values and choose it in index.ts.

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export const en = {
  locale: 'en',
  appName: 'YouTube Sorter',

  nav: {
    label: 'Views',
    menu: 'Menu',
    all: 'All',
    uncategorised: 'Uncategorised',
    watchLater: 'Watch later',
    channels: 'Channels',
    categories: 'Categories',
    settings: 'Settings',
  },

  feed: {
    list: 'Videos',
    search: 'Search videos',
    hideWatched: 'Hide watched',
    refresh: 'Refresh',
    refreshing: 'Refreshing',
    progress: (done: number, total: number) => `${done} of ${total} channels`,
    lastUpdated: (when: string) => `Last updated ${when}`,
    neverUpdated: 'Not updated yet',
    short: 'Short',
    watched: 'Watched',
    watchLater: 'Watch later',
    saved: 'Saved',
    showMore: 'Show more',
    hidden: (watched: number, shorts: number) =>
      [
        watched > 0 ? count(watched, 'watched video hidden', 'watched videos hidden') : '',
        shorts > 0 ? count(shorts, 'Short hidden', 'Shorts hidden') : '',
      ]
        .filter(Boolean)
        .join(', '),
    failed: (n: number) => `${count(n, "channel couldn't", "channels couldn't")} be refreshed. Showing the last loaded videos.`,
    seeChannels: 'See channels',
    noChannels: 'No channels yet. Add the channels you follow to see their latest videos here.',
    addChannels: 'Add channels',
    noVideos: 'No videos to show here.',
    allWatched: 'The videos here are hidden because you watched them. Turn off Hide watched to see them.',
    noChannelsInView: 'No channels in this category yet. Choose them on the Channels page.',
    noMatches: 'No videos match your search.',
    noWatchLater: 'Nothing saved yet. Choose Watch later on any video to keep it here.',
    openFailed: "Couldn't open the browser.",
  },

  channels: {
    list: 'Channels',
    url: 'Channel URL',
    urlHint: 'For example https://www.youtube.com/@name',
    add: 'Add channel',
    adding: 'Adding…',
    added: (title: string) => `Added ${title}.`,
    alreadyThere: (title: string) => `${title} is already in your list.`,
    takeout: 'Import from Google Takeout (subscriptions.csv)',
    imported: (added: number, existing: number) =>
      `${count(added, 'channel', 'channels')} added, ${existing} already in your list.`,
    takeoutEmpty: "This file has no channels. Choose the subscriptions.csv file from your Google Takeout export.",
    errors: {
      notChannel: "This isn't a YouTube channel address. Paste one like https://www.youtube.com/@name.",
      notFound: "This channel couldn't be found on YouTube. Check the address.",
      network: "Couldn't reach YouTube. Check your internet connection and try again.",
    },
    search: 'Search channels',
    noMatches: 'No channels match your search.',
    empty: 'No channels yet.',
    count: (n: number) => count(n, 'channel', 'channels'),
    categories: 'Categories',
    noCategories: 'No categories yet. Create one on the Categories page.',
    remove: 'Remove',
    failed: {
      notFound: "Couldn't load: channel feed not found",
      network: "Couldn't load: no answer from YouTube",
      badFeed: "Couldn't load: YouTube sent an unreadable feed",
    },
    untitled: (id: string) => `Channel ${id}`,
    confirmRemove: (title: string) => `Remove ${title}?`,
    confirmRemoveText: 'Its videos leave your feed. Videos you saved to Watch later stay there.',
    confirmRemoveButton: 'Remove channel',
  },

  categories: {
    list: 'Categories',
    name: 'New category',
    create: 'Create',
    empty: 'No categories yet. Create one, for example Study or Chill.',
    rename: 'Rename',
    newName: (name: string) => `New name for ${name}`,
    save: 'Save',
    moveUp: 'Move up',
    moveDown: 'Move down',
    remove: 'Delete',
    channelCount: (n: number) => count(n, 'channel', 'channels'),
    problems: {
      length: 'Use a name with 1 to 50 characters.',
      duplicate: 'You already have a category with this name.',
    },
    confirmDelete: (name: string) => `Delete ${name}?`,
    confirmDeleteText: 'Its channels stay in your list.',
    confirmDeleteButton: 'Delete category',
  },

  settings: {
    showShorts: 'Show Shorts',
    markWatchedOnOpen: 'Mark videos as watched when I open them',
    backup: 'Backup',
    backupText: 'A backup holds your channels, categories, Watch later, watched videos and settings.',
    exportBackup: 'Export backup',
    exported: 'Backup saved.',
    exportFailed: "Couldn't save the backup.",
    importBackup: 'Import backup',
    imported: 'Backup restored.',
    importErrors: {
      invalid: "This file isn't a YouTube Sorter backup. Nothing was changed.",
      version: 'This backup was made by a different version of YouTube Sorter. Nothing was changed.',
    },
    confirmImport: 'Replace your data with this backup?',
    confirmImportText: 'Everything you have now is replaced: channels, categories, Watch later, watched videos and settings.',
    confirmImportButton: 'Replace my data',
  },

  notices: {
    badData: (copy: string) => `Your saved data couldn't be read, so the app started empty. The unreadable file was kept at ${copy}`,
    badDataNoCopy: "Your saved data couldn't be read or copied. The app started empty and won't save changes, so the file stays as it is.",
    badCache: 'The saved feed was damaged. Choose Refresh to load it again.',
    saveFailed: "Couldn't save your last change. Check that the disk isn't full.",
    dismiss: 'Dismiss',
  },

  cancel: 'Cancel',
};

export type Strings = typeof en;
