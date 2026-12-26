import { useState } from 'preact/hooks';
import type { AppStore, Notice } from '../core/store';
import { t } from '../strings';
import { useStore } from './hooks';

function noticeText(notice: Notice): string {
  if (notice.code === 'saveFailed') return t.notices.saveFailed;
  if (notice.code === 'openFailed') return t.notices.openFailed;
  if (notice.file === 'cache') return t.notices.badCache;
  return notice.copy === null ? t.notices.badDataNoCopy : t.notices.badData(notice.copy);
}

interface Props {
  store: AppStore;
  showChannel: (name: string) => void;
  focusHeading: () => void;
}

/** Every warning of the app, behind one button. Those about the user's own data open it by themselves. */
export function Warnings({ store, showChannel, focusHeading }: Props) {
  const { data, cache, notices } = useStore(store);
  /** The user's last choice, and the notices there were then. */
  const [chosen, setChosen] = useState<{ open: boolean; seen: Notice[] } | null>(null);
  const failed = data.channels
    .flatMap((c) => {
      const feed = cache.feeds[c.id];
      if (!feed?.failed) return [];
      return [{ id: c.id, name: c.title || t.channels.untitled(c.id), reason: feed.failed, hasVideos: feed.videos.length > 0 }];
    })
    .sort((a, b) => a.name.localeCompare(b.name, t.locale));
  const total = notices.length + failed.length;
  if (total === 0) return null;
  const open = chosen && notices.every((n) => chosen.seen.includes(n)) ? chosen.open : notices.length > 0;
  const title = t.warnings.title(total);
  return (
    <section class="warnings">
      <div role="status">
        <button type="button" class="balloon" aria-expanded={open} onClick={() => setChosen({ open: !open, seen: notices })}>
          <span aria-hidden="true">⚠ </span>
          {title}
        </button>
      </div>
      {open && (
        <ul aria-label={title}>
          {notices.map((notice, i) => (
            <li key={`notice${i}`}>
              <p role="alert">{noticeText(notice)}</p>
              <button type="button" onClick={() => { store.dismissNotice(notice); setTimeout(focusHeading); }}>{t.notices.dismiss}</button>
            </li>
          ))}
          {failed.map(({ id, name, reason, hasVideos }) => (
            <li key={id}>
              <div>
                <p dir="auto">{t.warnings.channel(name, hasVideos)}</p>
                <p class="reason">{t.channels.failed[reason]}</p>
              </div>
              <button type="button" aria-label={`${t.warnings.showChannel}: ${name}`} onClick={() => showChannel(name)}>{t.warnings.showChannel}</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
