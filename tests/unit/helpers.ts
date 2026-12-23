import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { FileName, Ports } from '../../src/core/ports';

const root = join(import.meta.dirname, '../fixtures');
export const fixture = (path: string) => readFileSync(join(root, path), 'utf8');

export const STUDY = 'UCstudyFixture0000000000';
export const SPORT = 'UCsportFixture0000000000';
export const GAMES = 'UCgamesFixture0000000000';
export const WORLD = 'UCworldFixture0000000000';
export const COOK = 'UCcookFixture00000000000';
export const TRAIN = 'UCtrainFixture0000000000';

type Answer = { status: number; body: string } | Error;

/** In-memory ports. HTTP answers come from tests/fixtures/youtube unless `answers` overrides a URL. */
export function fakePorts() {
  const files = new Map<string, string>();
  const requests: string[] = [];
  const opened: string[] = [];
  const saved: { name: string; text: string }[] = [];
  const answers = new Map<string, Answer>();
  const unreadable = new Set<FileName>();
  const control = { offline: false, failWrites: false, failCopies: false, cancelExport: false };

  const ports: Ports = {
    http: {
      async getText(url) {
        requests.push(url);
        await Promise.resolve();
        if (control.offline) throw new Error('offline');
        const answer = answers.get(url);
        if (answer instanceof Error) throw answer;
        if (answer) return answer;
        const u = new URL(url);
        const channel = u.searchParams.get('channel_id');
        const file = channel ? `feeds/${channel}.xml` : `pages${decodeURIComponent(u.pathname)}.html`;
        try {
          return { status: 200, body: fixture(`youtube/${file}`) };
        } catch {
          return { status: 404, body: '' };
        }
      },
    },
    storage: {
      async read(file) {
        if (unreadable.has(file)) throw new Error('unreadable');
        return files.get(file) ?? null;
      },
      async write(file, text) {
        if (control.failWrites) throw new Error('disk full');
        files.set(file, text);
      },
      async keepBadCopy(file) {
        if (control.failCopies) throw new Error('copy failed');
        files.set(`${file}.bad`, files.get(file) ?? '');
        unreadable.delete(file);
        return `/data/${file}.bad.json`;
      },
    },
    links: { async open(url) { opened.push(url); } },
    exports: {
      async save(name, text) {
        if (control.cancelExport) return false;
        saved.push({ name, text });
        return true;
      },
    },
  };
  return { ports, files, requests, opened, saved, answers, unreadable, control };
}
