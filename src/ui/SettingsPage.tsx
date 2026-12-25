import { useState } from 'preact/hooks';
import { BackupError, readBackup } from '../core/backup';
import type { AppStore } from '../core/store';
import { t } from '../strings';
import type { Confirmation } from './Dialog';
import { FileButton } from './FileButton';
import { useStore } from './hooks';

export function SettingsPage({ store, ask }: { store: AppStore; ask: (confirmation: Confirmation) => void }) {
  const { settings } = useStore(store).data;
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
    </>
  );
}
