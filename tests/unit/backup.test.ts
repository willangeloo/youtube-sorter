import { describe, expect, it, vi } from 'vitest';
import { BackupError, readBackup, writeBackup } from '../../src/core/backup';
import { emptyData, feedUrl, thumbnailUrl, videoUrl, type UserData } from '../../src/core/model';
import { AppStore } from '../../src/core/store';
import { SPORT, STUDY, fakePorts } from './helpers';

const NOW = new Date('2026-12-23T10:00:00.000Z');

const saved = {
  id: 'study1_fixt',
  channelId: STUDY,
  title: 'A saved video',
  published: '2026-12-20T12:00:00Z',
  isShort: false,
  channelTitle: 'Quiet Study Room',
  thumbnail: thumbnailUrl('study1_fixt'),
  url: videoUrl('study1_fixt'),
  addedAt: '2026-12-21T12:00:00.000Z',
};

const full = (): UserData => ({
  formatVersion: 1,
  categories: [{ id: 'a', name: 'Study' }],
  channels: [{ id: STUDY, title: 'Quiet Study Room', categoryIds: ['a'] }],
  watchLater: [saved],
  watched: ['study2_fixt'],
  settings: { showShorts: true, markWatchedOnOpen: true, showWatchedIn: ['all'] },
});

const file = (changes: object = {}) =>
  JSON.stringify({ ...full(), app: 'youtube-sorter', exportedAt: NOW.toISOString(), ...changes });

async function open(seed: UserData = emptyData()) {
  const fake = fakePorts();
  fake.files.set('data', JSON.stringify(seed));
  const store = new AppStore(fake.ports, { now: () => NOW });
  await store.init();
  return { ...fake, store };
}

describe('export', () => {
  it('Y-Y8-01 writes all user data with a format version', async () => {
    const { store, saved: exported } = await open(full());
    await expect(store.exportBackup()).resolves.toBe(true);
    expect(exported).toHaveLength(1);
    expect(exported[0]?.name).toMatch(/\.json$/);
    expect(JSON.parse(exported[0]?.text ?? '')).toEqual(JSON.parse(file()));
  });

  it('Y-Y8-01 writes an empty library that can be read back', () => {
    expect(readBackup(writeBackup(emptyData(), NOW))).toEqual(emptyData());
  });

  it('Y-Y8-01 returns false when the user cancels', async () => {
    const { store, control, saved: exported } = await open(full());
    control.cancelExport = true;
    await expect(store.exportBackup()).resolves.toBe(false);
    expect(exported).toEqual([]);
  });
});

describe('import', () => {
  it('Y-Y8-02 restores everything, saves it and loads the new feeds', async () => {
    const { store, ports, requests } = await open();
    store.importBackup(file());
    expect(store.state.data).toEqual(full());
    await vi.waitFor(() => expect(store.state.cache.feeds[STUDY]).toBeDefined());
    expect(requests).toEqual([feedUrl(STUDY)]);
    await store.flush();
    const again = new AppStore(ports);
    await again.init();
    expect(again.state.data).toEqual(full());
  });

  it('Y-Y8-02 loads only the feeds of channels it did not have', async () => {
    const { store, requests } = await open(full());
    store.importBackup(
      file({ channels: [...full().channels, { id: SPORT, title: 'Harbour Football', categoryIds: [] }] }),
    );
    await vi.waitFor(() => expect(store.state.cache.feeds[SPORT]).toBeDefined());
    expect(requests).toEqual([feedUrl(SPORT)]);
  });

  it('Y-Y8-02 rebuilds addresses, drops unknown categories and duplicate channels', () => {
    const channel = { id: STUDY, title: 'Quiet Study Room', categoryIds: ['a', 'gone'] };
    const read = readBackup(
      file({
        channels: [channel, channel],
        watchLater: [{ ...saved, thumbnail: 'https://evil.example/t.jpg', url: 'https://evil.example/w' }],
      }),
    );
    expect(read.channels).toEqual([{ ...channel, categoryIds: ['a'] }]);
    expect(read.watchLater).toEqual([saved]);
  });

  it.each([
    ['text that is not JSON', 'not json', 'invalid'],
    ['another JSON file', '{"hello":1}', 'invalid'],
    ['another app', file({ app: 'other' }), 'invalid'],
    ['wrong types', file({ channels: 'none' }), 'invalid'],
    ['a bad entry after good ones', file({ watched: ['study2_fixt', 7] }), 'invalid'],
    ['wrong settings', file({ settings: { showShorts: 'yes' } }), 'invalid'],
    ['a bad channel id', file({ channels: [{ id: 'x&y=1', title: '', categoryIds: [] }] }), 'invalid'],
    ['a bad video id', file({ watchLater: [{ ...saved, id: '"><script>' }] }), 'invalid'],
    ['a newer format', file({ formatVersion: 2 }), 'version'],
  ])('Y-Y8-02 refuses %s and changes nothing', async (_, text, code) => {
    const { store, files, requests } = await open(full());
    const before = files.get('data');
    expect(() => readBackup(text)).toThrow(BackupError);
    expect(() => store.importBackup(text)).toThrow(expect.objectContaining({ code }));
    await store.flush();
    expect(store.state.data).toEqual(full());
    expect(files.get('data')).toBe(before);
    expect(requests).toEqual([]);
  });
});
