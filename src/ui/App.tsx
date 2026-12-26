import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { viewKey, type Color, type View } from '../core/model';
import type { AppStore } from '../core/store';
import { t } from '../strings';
import { CategoriesPage } from './CategoriesPage';
import { ChannelsPage } from './ChannelsPage';
import { ConfirmDialog, type Confirmation } from './Dialog';
import { FeedPage } from './FeedPage';
import { useSingleClicks, useStore, useTheme } from './hooks';
import { PlaylistsPage } from './PlaylistsPage';
import { SettingsPage } from './SettingsPage';
import { Warnings } from './Warnings';

type Page =
  | Exclude<View, { kind: 'home' }>
  | { kind: 'home' }
  | { kind: 'manageCategories' }
  | { kind: 'managePlaylists' }
  | { kind: 'settings' };

const pageKey = (page: Page) => ('id' in page ? viewKey(page) : page.kind);

export function App({ store }: { store: AppStore }) {
  const { data } = useStore(store);
  useSingleClicks();
  useTheme(data.settings.theme);
  const [chosen, setPage] = useState<Page>({ kind: 'home' });
  const [homeCategories, setHomeCategories] = useState<string[]>([]);
  /** What Channels > All and Uncategorised show. */
  const [tab, setTab] = useState<'channels' | 'videos'>('channels');
  /** What the channel list searches for when it opens. A new object opens it anew. */
  const [channelSearch, setChannelSearch] = useState({ text: '', opened: 0 });
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const opener = useRef<Element | null>(null);

  // A category or playlist that is gone (deleted, or replaced by a backup) leads back to Home.
  const owner =
    chosen.kind === 'category' ? data.categories.find((c) => c.id === chosen.id)
    : chosen.kind === 'playlist' ? data.playlists.find((p) => p.id === chosen.id)
    : undefined;
  const page: Page = 'id' in chosen && !owner ? { kind: 'home' } : chosen;
  const title = 'id' in page ? (owner?.name ?? '') : page.kind === 'all' ? t.headings.all : t.nav[page.kind];
  const key = pageKey(page);
  // Only favourites have a button to unselect them.
  const selected = homeCategories.filter((id) => data.categories.some((c) => c.id === id && c.favourite));

  const heading = useRef<HTMLHeadingElement>(null);
  const focusHeading = () => heading.current?.focus();
  /** `focus` when the pressed button disappears with the change. */
  const go = (next: Page, focus: boolean) => {
    setPage(next);
    setTab('channels');
    setChannelSearch(({ opened }) => ({ text: '', opened: opened + 1 }));
    setMenuOpen(false);
    if (focus) setTimeout(focusHeading);
  };
  const showChannel = (name: string) => {
    go({ kind: 'all' }, true);
    setChannelSearch(({ opened }) => ({ text: name, opened: opened + 1 }));
  };
  const ask = (next: Confirmation) => {
    opener.current = document.activeElement;
    setConfirmation(next);
  };
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [key]);

  const link = (target: Page, label: string, color?: Color) => (
    <li key={pageKey(target)}>
      <button type="button" data-color={color} aria-current={pageKey(target) === key ? 'page' : undefined} onClick={() => go(target, menuOpen)} dir="auto">
        {label}
      </button>
    </li>
  );
  const group = (label: string, links: ComponentChildren) => (
    <>
      <h2>{label}</h2>
      <ul>{links}</ul>
    </>
  );
  const common = { store, ask, focusHeading };
  const feed = (view: View) => (
    <FeedPage
      key={key}
      store={store}
      view={view}
      onHomeCategories={setHomeCategories}
      goToChannels={() => go({ kind: 'all' }, true)}
      showChannel={showChannel}
      focusHeading={focusHeading}
    />
  );
  const channels = (kind: 'all' | 'uncategorised') => (
    <>
      <div class="switch" role="group" aria-label={t.tabs.label}>
        {(['channels', 'videos'] as const).map((one) => (
          <button type="button" key={one} aria-pressed={tab === one} onClick={() => setTab(one)}>{t.tabs[one]}</button>
        ))}
      </div>
      {tab === 'videos'
        ? feed({ kind })
        : <ChannelsPage key={`${key} ${channelSearch.opened}`} {...common} uncategorised={kind === 'uncategorised'} initialSearch={channelSearch.text} />}
    </>
  );

  return (
    <div class="app">
      <header class={menuOpen ? 'side open' : 'side'}>
        <div class="brand">
          <span>{t.appName}</span>
          <button type="button" class="menu" aria-expanded={menuOpen} aria-controls="views" onClick={() => setMenuOpen(!menuOpen)}>
            {t.nav.menu}
          </button>
        </div>
        <nav id="views" aria-label={t.nav.label}>
          <ul>{link({ kind: 'home' }, t.nav.home)}</ul>
          {group(t.nav.categories, [
            ...data.categories.map((c) => link({ kind: 'category', id: c.id }, c.name, c.color)),
            link({ kind: 'manageCategories' }, t.nav.manageCategories),
          ])}
          {group(t.nav.playlists, [
            link({ kind: 'watchLater' }, t.nav.watchLater),
            ...data.playlists.map((p) => link({ kind: 'playlist', id: p.id }, p.name)),
            link({ kind: 'managePlaylists' }, t.nav.managePlaylists),
          ])}
          {group(t.nav.channels, [link({ kind: 'all' }, t.nav.all), link({ kind: 'uncategorised' }, t.nav.uncategorised)])}
          <ul class="last">{link({ kind: 'settings' }, t.nav.settings)}</ul>
        </nav>
      </header>
      <main>
        <Warnings store={store} showChannel={showChannel} focusHeading={focusHeading} />
        <h1 ref={heading} tabIndex={-1} dir="auto">{title}</h1>
        {page.kind === 'manageCategories' ? <CategoriesPage {...common} />
          : page.kind === 'managePlaylists' ? <PlaylistsPage {...common} />
          : page.kind === 'settings' ? <SettingsPage store={store} ask={ask} />
          : page.kind === 'all' || page.kind === 'uncategorised' ? channels(page.kind)
          : feed(page.kind === 'home' ? { kind: 'home', categoryIds: selected } : page)}
      </main>
      {confirmation && (
        <ConfirmDialog
          {...confirmation}
          onClose={() => {
            setConfirmation(null);
            if (opener.current instanceof HTMLElement) opener.current.focus();
          }}
        />
      )}
    </div>
  );
}
