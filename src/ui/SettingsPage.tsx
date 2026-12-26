import { useState } from 'preact/hooks';
import { BackupError, readBackup } from '../core/backup';
import { COLORS, THEMES } from '../core/model';
import type { AppStore } from '../core/store';
import { t } from '../strings';
import type { Confirmation } from './Dialog';
import { FileButton } from './FileButton';
import { useStore } from './hooks';
import { Progress } from './FeedPage';

export function SettingsPage({ store, ask }: { store: AppStore; ask: (confirmation: Confirmation) => void }) {
  const { data, progress } = useStore(store);
  const { settings, categories } = data;
  const [message, setMessage] = useState<{ text: string; bad: boolean } | null>(null);

  const exportBackup = async () => {
    setMessage(null);
    try {
      if (await store.exportBackup()) setMessage({ text: t.settings.exported, bad: false });
    } catch {
      setMessage({ text: t.settings.exportFailed, bad: true });
    }
  };

  const importBackup = (text: string) => {
    setMessage(null);
    try {
      readBackup(text);
    } catch (error) {
      setMessage({ text: t.settings.importErrors[error instanceof BackupError ? error.code : 'invalid'], bad: true });
      return;
    }
    ask({
      title: t.settings.confirmImport,
      text: t.settings.confirmImportText,
      confirm: t.settings.confirmImportButton,
      onConfirm: () => {
        store.importBackup(text);
        setMessage({ text: t.settings.imported, bad: false });
      },
    });
  };

  return (
    <>
      <h2>{t.settings.refresh}</h2>
      <div class="toolbar">
        <button type="button" disabled={data.channels.length === 0} aria-disabled={store.covers(data.channels.map((c) => c.id))} onClick={() => void store.refresh()}>
          {t.settings.refreshAll}
        </button>
        {progress && <Progress {...progress} />}
      </div>
      <h2>{t.settings.videos}</h2>
      <div class="settings">
        <label class="check">
          <input type="checkbox" checked={settings.showShorts} onChange={(e) => store.setShowShorts(e.currentTarget.checked)} />
          {t.settings.showShorts}
        </label>
        <label class="check">
          <input type="checkbox" checked={settings.markWatchedOnOpen} onChange={(e) => store.setMarkWatchedOnOpen(e.currentTarget.checked)} />
          {t.settings.markWatchedOnOpen}
        </label>
      </div>
      <h2>{t.settings.backup}</h2>
      <p>{t.settings.backupText}</p>
      <div class="toolbar">
        <button type="button" onClick={() => void exportBackup()}>{t.settings.exportBackup}</button>
        <FileButton label={t.settings.importBackup} accept=".json,application/json" onText={importBackup} />
      </div>
      <p role="status" class={message?.bad ? 'message bad' : 'message'}>{message?.text}</p>
      <h2>{t.settings.customisation}</h2>
      <label class="choice">
        {t.settings.theme}
        <select value={settings.theme} onChange={(e) => store.setTheme(THEMES[e.currentTarget.selectedIndex] ?? 'system')}>
          {THEMES.map((theme) => <option key={theme} value={theme}>{t.settings.themes[theme]}</option>)}
        </select>
      </label>
      <fieldset class="colors">
        <legend>{t.settings.categoryColors}</legend>
        {categories.length === 0 && <p class="muted">{t.channels.noCategories}</p>}
        {categories.map((c) => (
          <label class="choice" key={c.id}>
            <span class="tag" data-color={c.color} dir="auto">{c.name}</span>
            <select value={c.color} onChange={(e) => store.setCategoryColor(c.id, COLORS[e.currentTarget.selectedIndex] ?? c.color)}>
              {COLORS.map((color) => <option key={color} value={color}>{t.settings.colors[color]}</option>)}
            </select>
          </label>
        ))}
      </fieldset>
    </>
  );
}
