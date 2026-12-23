import { useEffect, useRef, useState } from 'preact/hooks';
import type { View } from '../core/model';
import { viewKey } from '../core/model';
import type { AppStore, Notice } from '../core/store';
import { t } from '../strings';
import { CategoriesPage } from './CategoriesPage';
import { ChannelsPage } from './ChannelsPage';
import { ConfirmDialog, type Confirmation } from './Dialog';
import { FeedPage } from './FeedPage';
import { useSingleClicks, useStore } from './hooks';
import { SettingsPage } from './SettingsPage';

type Page = View | { kind: 'channels' } | { kind: 'categories' } | { kind: 'settings' };

const pageKey = (page: Page) => (page.kind === 'category' ? viewKey(page) : page.kind);

function noticeText(notice: Notice): string {
  if (notice.code === 'saveFailed') return t.notices.saveFailed;
  if (notice.file === 'cache') return t.notices.badCache;
  return notice.copy === null ? t.notices.badDataNoCopy : t.notices.badData(notice.copy);
}

export function App({ store }: { store: AppStore }) {
  const { data, notices } = useStore(store);
  useSingleClicks();
  const [chosen, setPage] = useState<Page>({ kind: 'all' });
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const opener = useRef<Element | null>(null);

  const category = chosen.kind === 'category' ? data.categories.find((c) => c.id === chosen.id) : undefined;
  const page: Page = chosen.kind === 'category' && !category ? { kind: 'all' } : chosen;
  const title = page.kind === 'category' ? (category?.name ?? '') : t.nav[page.kind];
  const key = pageKey(page);

  const heading = useRef<HTMLHeadingElement>(null);
  const focusHeading = () => heading.current?.focus();
  /** `focus` when the pressed button disappears with the change. */
  const go = (next: Page, focus: boolean) => {
    setPage(next);
    setMenuOpen(false);
    if (focus) setTimeout(focusHeading);
  };
  const ask = (next: Confirmation) => {
    opener.current = document.activeElement;
    setConfirmation(next);
  };
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [key]);

  const link = (target: Page, label: string) => (
    <li key={pageKey(target)}>
      <button type="button" aria-current={pageKey(target) === key ? 'page' : undefined} onClick={() => go(target, menuOpen)} dir="auto">
        {label}
      </button>
    </li>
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
          <ul>
            {link({ kind: 'all' }, t.nav.all)}
            {data.categories.map((c) => link({ kind: 'category', id: c.id }, c.name))}
            {link({ kind: 'uncategorised' }, t.nav.uncategorised)}
          </ul>
          <ul>{link({ kind: 'watchLater' }, t.nav.watchLater)}</ul>
          <ul>
            {link({ kind: 'channels' }, t.nav.channels)}
            {link({ kind: 'categories' }, t.nav.categories)}
            {link({ kind: 'settings' }, t.nav.settings)}
          </ul>
        </nav>
      </header>
      <main>
        {notices.map((notice, i) => (
          <div class="notice" role="alert" key={i}>
            <p>{noticeText(notice)}</p>
            <button type="button" onClick={() => { store.dismissNotice(notice); setTimeout(focusHeading); }}>{t.notices.dismiss}</button>
          </div>
        ))}
        <h1 ref={heading} tabIndex={-1} dir="auto">{title}</h1>
        {page.kind === 'channels' ? (
          <ChannelsPage store={store} ask={ask} focusHeading={focusHeading} />
        ) : page.kind === 'categories' ? (
          <CategoriesPage store={store} ask={ask} focusHeading={focusHeading} />
        ) : page.kind === 'settings' ? (
          <SettingsPage store={store} ask={ask} />
        ) : (
          <FeedPage key={key} store={store} view={page} goToChannels={() => go({ kind: 'channels' }, true)} focusHeading={focusHeading} />
        )}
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
