import { describe, expect, it, vi } from 'vitest';
import { feedUrl } from '../../src/core/model';
import { AppStore } from '../../src/core/store';
import { parseTakeout } from '../../src/core/takeout';
import { COOK, SPORT, STUDY, fakePorts, fixture } from './helpers';

const row = (id: string, title: string) => `${id},http://www.youtube.com/channel/${id},${title}`;
const csv = (...rows: string[]) => ['Channel Id,Channel Url,Channel Title', ...rows].join('\n');

async function open() {
  const fake = fakePorts();
  const store = new AppStore(fake.ports);
  await store.init();
  return { ...fake, store };
}

describe('Takeout import', () => {
  it('Y-Y1-04 adds every channel, loads their feeds and reports the counts', async () => {
    const { store } = await open();
    expect(store.importTakeout(fixture('subscriptions.csv'))).toEqual({ added: 6, existing: 0 });
    expect(store.state.data.channels).toHaveLength(6);
    expect(store.state.data.channels.map((c) => c.title)).toContain('Café Ñandú ☕');
    await vi.waitFor(() => expect(Object.keys(store.state.cache.feeds)).toHaveLength(6));
    expect(store.importTakeout(fixture('subscriptions.csv'))).toEqual({ added: 0, existing: 6 });
  });

  it('Y-Y1-04 loads only the feeds of the new channels', async () => {
    const { store, requests } = await open();
    store.importTakeout(csv(row(STUDY, 'Quiet Study Room')));
    await vi.waitFor(() => expect(store.state.cache.feeds[STUDY]).toBeDefined());
    requests.length = 0;
    expect(store.importTakeout(csv(row(STUDY, 'Quiet Study Room'), row(SPORT, 'Harbour Football')))).toEqual({
      added: 1,
      existing: 1,
    });
    await vi.waitFor(() => expect(store.state.cache.feeds[SPORT]).toBeDefined());
    expect(requests).toEqual([feedUrl(SPORT)]);
  });

  it('Y-Y1-04 reads a BOM, a translated header, CRLF and quoted titles', () => {
    const text = `\uFEFFID do canal,URL do canal,Título do canal\r\n${row(STUDY, '"Study, ""quiet"" room"')}\r\n${row(SPORT, 'Futebol')}\r\n\r\n`;
    expect(parseTakeout(text)).toEqual([
      { id: STUDY, title: 'Study, "quiet" room' },
      { id: SPORT, title: 'Futebol' },
    ]);
  });

  it.each(['', 'Channel Id,Channel Url,Channel Title\n', 'name,age\nsomebody,3\n'])(
    'Y-Y1-04 finds no channels in %j',
    async (text) => {
      expect(parseTakeout(text)).toEqual([]);
      const { store, requests } = await open();
      expect(store.importTakeout(text)).toEqual({ added: 0, existing: 0 });
      expect(store.state.data.channels).toEqual([]);
      expect(requests).toEqual([]);
    },
  );

  it('Y-Y1-05 stores a channel once whether added by id, handle or CSV', async () => {
    const { store } = await open();
    await store.addChannel(`youtube.com/channel/${STUDY}`);
    await expect(store.addChannel('youtube.com/@study')).resolves.toEqual({
      added: false,
      title: 'Quiet Study Room',
    });
    expect(store.importTakeout(csv(row(STUDY, 'Quiet Study Room')))).toEqual({ added: 0, existing: 1 });
    expect(store.state.data.channels).toHaveLength(1);
  });

  it('Y-Y1-05 stores repeated CSV rows once', async () => {
    const { store } = await open();
    const result = store.importTakeout(csv(row(COOK, 'Slow Kitchen'), row(COOK, 'Slow Kitchen')));
    expect(result.added).toBe(1);
    expect(store.state.data.channels).toHaveLength(1);
  });

  it('Y-Y1-05 stores a channel once when two adds run at the same time', async () => {
    const { store } = await open();
    const results = await Promise.all([store.addChannel('youtube.com/@cook'), store.addChannel('youtube.com/@cook')]);
    expect(results.map((r) => r.added).sort()).toEqual([false, true]);
    expect(store.state.data.channels).toHaveLength(1);
  });
});
