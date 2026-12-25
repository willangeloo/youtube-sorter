import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Connect, Plugin } from 'vite';

/** Serves tests/fixtures/youtube as if it were www.youtube.com, under /__yt. Demo mode only. */
export function fixtureYouTube(): Plugin {
  const root = join(import.meta.dirname, 'tests/fixtures/youtube');
  const handler: Connect.NextHandleFunction = (req, res, next) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (!url.pathname.startsWith('/__yt/')) return next();
    const path = decodeURIComponent(url.pathname.slice('/__yt/'.length));
    const channel = url.searchParams.get('channel_id');
    const file = path === 'feeds/videos.xml' ? `feeds/${channel}.xml` : `pages/${path}.html`;
    if (!/^[\w@./-]+$/.test(file) || file.includes('..')) {
      res.statusCode = 404;
      res.end();
      return;
    }
    readFile(join(root, file)).then(
      (body) => res.end(body),
      () => {
        res.statusCode = 404;
        res.end();
      },
    );
  };
  return {
    name: 'fixture-youtube',
    configureServer: (server) => void server.middlewares.use(handler),
    configurePreviewServer: (server) => void server.middlewares.use(handler),
  };
}
