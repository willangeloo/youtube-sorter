import { render } from 'preact';
import { AppStore } from './core/store';
import { t } from './strings';
import { App } from './ui/App';
import { applyTheme } from './ui/hooks';

const { ports } = import.meta.env.MODE === 'demo' ? await import('./platform/demo') : await import('./platform/tauri');

document.title = t.appName;
document.documentElement.lang = t.locale;

// Until the user's choice is loaded.
applyTheme('system');
const store = new AppStore(ports);
await store.init();
const root = document.getElementById('app');
if (root) render(<App store={store} />, root);
