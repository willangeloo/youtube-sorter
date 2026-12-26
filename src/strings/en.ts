// Every text the user can see. To translate, copy this file (for example to pt-BR.ts), translate the
// values and choose it in index.ts.

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export const en = {
  locale: 'en',
  appName: 'YouTube Sorter',

  nav: {
    label: 'Views',
    menu: 'Menu',
    home: 'Home',
    categories: 'Categories',
    manageCategories: 'Manage categories',
    playlists: 'Playlists',
    managePlaylists: 'Manage playlists',
    watchLater: 'Watch later',
    channels: 'Channels',
    all: 'All',
    uncategorised: 'Uncategorised',
    settings: 'Settings',
  },

  /** Page headings that differ from the left bar. */
  headings: {
    all: 'All channels',
  },

  warnings: {
    title: (n: number) => count(n, 'warning', 'warnings'),
    channel: (title: string, hasVideos = true) =>
      `${title} couldn't be refreshed.${hasVideos ? ' Showing its last loaded videos.' : ''}`,
    showChannel: 'Show channel',
  },

  /** The switch on Channels > All and Uncategorised. */
  tabs: {
    label: 'Show',
    channels: 'Channels',
    videos: 'Videos',
  },

  feed: {
    list: 'Videos',
    search: 'Search videos',
    searchHome: 'Search channels and videos',
    foundChannels: 'Channels found',
    favourites: 'Favourite categories',
    noFavourites: 'Mark categories as favourites to get buttons for them here.',
    layout: 'Layout',
    cards: 'Cards',
    rows: 'List',
    views: (n: number, short: string) => `${short} ${n === 1 ? 'view' : 'views'}`,
    likes: (n: number, short: string) => `${short} ${n === 1 ? 'like' : 'likes'}`,
    more: 'More',
    hideWatched: 'Hide watched',
    refresh: 'Refresh',
    refreshing: 'Refreshing',
    progress: (done: number, total: number) => `${done} of ${total} channels`,
    lastUpdated: (when: string) => `Last updated ${when}`,
    neverUpdated: 'Not updated yet',
    short: 'Short',
    watched: 'Watched',
    showMore: 'Show more',
    hidden: (watched: number, shorts: number) =>
      [
        watched > 0 ? count(watched, 'watched video hidden', 'watched videos hidden') : '',
        shorts > 0 ? count(shorts, 'Short hidden', 'Shorts hidden') : '',
      ]
        .filter(Boolean)
        .join(', '),
    noChannels: 'No channels yet. Add the channels you follow to see their latest videos here.',
    addChannels: 'Add channels',
    noVideos: 'No videos to show here.',
    allWatched: 'The videos here are hidden because you watched them. Turn off Hide watched to see them.',
    noChannelsInView: 'No channels here yet. Give channels a category under Channels, All.',
    noMatches: 'No videos match your search.',
    noneSaved: 'Nothing saved yet. Choose the three dots on any video to keep it here.',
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
    allCategorised: 'Every channel has a category.',
    count: (n: number) => count(n, 'channel', 'channels'),
    categories: 'Categories',
    noCategories: 'No categories yet. Create one under Manage categories.',
    remove: 'Remove',
    failed: {
      notFound: "Couldn't load: channel feed not found",
      network: "Couldn't load: no answer from YouTube",
      badFeed: "Couldn't load: YouTube sent an unreadable feed",
    },
    untitled: (id: string) => `Channel ${id}`,
    confirmRemove: (title: string) => `Remove ${title}?`,
    confirmRemoveText: 'Its videos leave your feed. Videos you saved to Watch later or a playlist stay there.',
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
    favourite: 'Favourite',
    filter: 'Filter categories',
    noMatches: 'No category matches.',
    problems: {
      length: 'Use a name with 1 to 50 characters.',
      duplicate: 'You already have a category with this name.',
    },
    confirmDelete: (name: string) => `Delete ${name}?`,
    confirmDeleteText: 'Its channels stay in your list.',
    confirmDeleteButton: 'Delete category',
  },

  playlists: {
    list: 'Playlists',
    name: 'New playlist',
    create: 'Create',
    empty: 'No playlists yet. Watch later is always there.',
    videoCount: (n: number) => count(n, 'video', 'videos'),
    duplicate: 'You already have a playlist with this name.',
    confirmDelete: (name: string) => `Delete ${name}?`,
    confirmDeleteText: 'The videos in it are removed from this playlist only.',
    confirmDeleteButton: 'Delete playlist',
  },

  /** The 3-dots menu of a video. */
  menu: {
    playlists: 'Playlists',
    categories: (channel: string) => `Categories of ${channel}`,
    notInList: 'This channel is no longer in your list, so it has no categories.',
    close: 'Close',
  },

  settings: {
    refresh: 'Refresh',
    refreshAll: 'Refresh all',
    videos: 'Videos',
    customisation: 'Customisation',
    theme: 'Theme',
    themes: { system: 'Same as system', light: 'Light', dark: 'Dark' },
    categoryColors: 'Category colours',
    colors: {
      teal: 'Teal', blue: 'Blue', purple: 'Purple', pink: 'Pink', red: 'Red',
      orange: 'Orange', green: 'Green', brown: 'Brown', grey: 'Grey',
    },
    showShorts: 'Show Shorts',
    markWatchedOnOpen: 'Mark videos as watched when I open them',
    backup: 'Backup',
    backupText: 'A backup holds your channels, categories, playlists, Watch later, watched videos and settings.',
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
    confirmImportText: 'Everything you have now is replaced: channels, categories, playlists, Watch later, watched videos and settings.',
    confirmImportButton: 'Replace my data',
  },

  notices: {
    badData: (copy: string) => `Your saved data couldn't be read, so the app started empty. The unreadable file was kept at ${copy}`,
    badDataNoCopy: "Your saved data couldn't be read or copied. The app started empty and won't save changes, so the file stays as it is.",
    badCache: 'The saved feed was damaged. Choose Refresh to load it again.',
    openFailed: "Couldn't open the browser.",
    saveFailed: "Couldn't save your last change. Check that the disk isn't full.",
    dismiss: 'Dismiss',
  },

  cancel: 'Cancel',
};

export type Strings = typeof en;
