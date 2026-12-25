import type { Ports } from '../core/ports';

/** Runs in a normal browser against the synthetic channels in tests/fixtures. For development and tests. */
const key = (file: string) => `youtube-sorter:${file}`;

export const ports: Ports = {
  http: {
    async getText(url) {
      const { pathname, search } = new URL(url);
      const response = await fetch(`/__yt${pathname}${search}`);
      return { status: response.status, body: await response.text() };
    },
  },
  storage: {
    read: async (file) => localStorage.getItem(key(file)),
    write: async (file, text) => localStorage.setItem(key(file), text),
    async keepBadCopy(file) {
      localStorage.setItem(`${key(file)}.bad`, localStorage.getItem(key(file)) ?? '');
      return `${key(file)}.bad`;
    },
  },
  links: {
    async open(url) {
      // Takes a moment, like the call to the desktop shell does.
      await new Promise((resolve) => setTimeout(resolve, 20));
      window.open(url, '_blank', 'noopener');
    },
  },
  exports: {
    async save(name, text) {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      link.download = name;
      link.click();
      URL.revokeObjectURL(link.href);
      return true;
    },
  },
};
