import { describe, expect, it } from 'vitest';
import { checkCategoryName, deleteCategory, moveCategory, sortedCategories } from '../../src/core/categories';
import { selectView } from '../../src/core/feed';
import { COLORS, emptyCache, emptyData, type UserData } from '../../src/core/model';
import { AppStore } from '../../src/core/store';
import { COOK, SPORT, STUDY, fakePorts } from './helpers';

const data = (): UserData => ({
  ...emptyData(),
  categories: [
    { id: 'a', name: 'Study', color: 'teal', favourite: false },
    { id: 'b', name: 'Sport', color: 'blue', favourite: false },
  ],
  channels: [
    { id: STUDY, title: 'Quiet Study Room', categoryIds: ['a', 'b'] },
    { id: SPORT, title: 'Harbour Football', categoryIds: ['b'] },
    { id: COOK, title: 'Slow Kitchen', categoryIds: [] },
  ],
});

async function open(seed: UserData = data()) {
  const fake = fakePorts();
  fake.files.set('data', JSON.stringify(seed));
  let n = 0;
  const store = new AppStore(fake.ports, { newId: () => `new${++n}` });
  await store.init();
  const names = () => store.state.data.categories.map((c) => c.name);
  return { ...fake, store, names };
}

describe('categories', () => {
  it('Y-Y2-01 creates, renames, reorders and deletes, and saves it', async () => {
    const { store, names, ports } = await open();
    expect(store.createCategory('  Cooking  ')).toBeNull();
    expect(store.renameCategory('a', 'Reading')).toBeNull();
    store.moveCategory('new1', -1);
    store.deleteCategory('b');
    expect(names()).toEqual(['Reading', 'Cooking']);
    await store.flush();
    const again = new AppStore(ports);
    await again.init();
    expect(again.state.data.categories).toEqual(store.state.data.categories);
  });

  it.each([
    ['x', undefined, null],
    ['x'.repeat(50), undefined, null],
    ['🎵'.repeat(50), undefined, null],
    [`  ${'x'.repeat(50)}  `, undefined, null],
    ['', undefined, 'length'],
    ['   ', undefined, 'length'],
    ['x'.repeat(51), undefined, 'length'],
    ['🎵'.repeat(51), undefined, 'length'],
    ['  sTUDY ', undefined, 'duplicate'],
    ['STUDY', 'a', null],
    ['sport', 'a', 'duplicate'],
  ])('Y-Y2-01 checks the name %j (renaming %s): %s', (name, ownId, problem) => {
    expect(checkCategoryName(data(), name, ownId)).toBe(problem);
  });

  it('Y-Y2-01 refuses a bad name in the store and changes nothing', async () => {
    const { store, names } = await open();
    expect(store.createCategory('study')).toBe('duplicate');
    expect(store.renameCategory('a', ' ')).toBe('length');
    expect(names()).toEqual(['Study', 'Sport']);
  });

  it('Y-Y2-01 moving past either end does nothing', () => {
    expect(moveCategory(data(), 'a', -1).categories).toEqual(data().categories);
    expect(moveCategory(data(), 'b', 1).categories).toEqual(data().categories);
    expect(moveCategory(data(), 'a', 1).categories.map((c) => c.id)).toEqual(['b', 'a']);
  });

  it('Y-Y2-02 puts a channel in zero, one or several categories', async () => {
    const { store } = await open();
    const cook = () => store.state.data.channels.find((c) => c.id === COOK)?.categoryIds;
    expect(cook()).toEqual([]);
    store.setChannelCategory(COOK, 'a', true);
    store.setChannelCategory(COOK, 'a', true);
    expect(cook()).toEqual(['a']);
    store.setChannelCategory(COOK, 'b', true);
    expect(cook()).toEqual(['a', 'b']);
    store.setChannelCategory(COOK, 'a', false);
    store.setChannelCategory(COOK, 'b', false);
    expect(cook()).toEqual([]);
  });

  it('Y-Y2-02 ignores an unknown channel', async () => {
    const { store } = await open();
    store.setChannelCategory('UCmissing000000000000000', 'a', true);
    expect(store.state.data.channels).toEqual(data().channels);
  });

  it('Y-Y2-03 deleting a category keeps every channel', () => {
    const after = deleteCategory(data(), 'b');
    expect(after.categories.map((c) => c.id)).toEqual(['a']);
    expect(after.channels.map((c) => c.categoryIds)).toEqual([['a'], [], []]);
  });

  it('Y-Y2-03 shows channels left in no category under Uncategorised', () => {
    const video = (id: string, channelId: string) => ({
      id,
      channelId,
      title: id,
      published: '2026-12-20T12:00:00Z',
      isShort: false,
      views: null,
      likes: null,
    });
    const cache = emptyCache();
    cache.feeds[STUDY] = { videos: [video('study1_fixt', STUDY)], failed: null, updated: null };
    cache.feeds[SPORT] = { videos: [video('sport1_fixt', SPORT)], failed: null, updated: null };
    const view = selectView(deleteCategory(data(), 'b'), cache, { kind: 'uncategorised' });
    expect(view.items.map((v) => v.id)).toEqual(['sport1_fixt']);
  });

  it('Y-Y2-03 deleting an unknown category changes nothing', () => {
    expect(deleteCategory(data(), 'nope')).toEqual(data());
  });
});

describe('choosing categories', () => {
  const named = (...names: string[]): UserData => ({
    ...emptyData(),
    categories: names.map((name, i) => ({ id: `c${i}`, name, color: 'teal', favourite: false })),
  });
  const list = (d: UserData, filter?: string) => sortedCategories(d, filter).map((c) => c.name);

  it('V-C-02 lists all categories alphabetically, ignoring case and accents', () => {
    const d = named('zoo', 'Études', 'apple', 'Eggs', 'Food');
    expect(list(d)).toEqual(['apple', 'Eggs', 'Études', 'Food', 'zoo']);
    expect(d.categories[0]?.name).toBe('zoo');
  });

  it('V-C-02 filters by part of the name, ignoring case and accents', () => {
    const d = named('Cafés', 'Study', 'DECAF');
    expect(list(d, 'CAFE')).toEqual(['Cafés']);
    expect(list(d, 'caf')).toEqual(['Cafés', 'DECAF']);
    expect(list(d, 'stüd')).toEqual(['Study']);
  });

  it('V-C-02 gives nothing when nothing matches', () => {
    expect(list(named('Study'), 'zzz')).toEqual([]);
    expect(list(emptyData())).toEqual([]);
  });
});

describe('favourites and colours', () => {
  it('V-C-03 marks and unmarks a favourite, and saves it', async () => {
    const { store, ports } = await open();
    store.setFavourite('b', true);
    await store.flush();
    const again = new AppStore(ports);
    await again.init();
    expect(again.state.data.categories.map((c) => c.favourite)).toEqual([false, true]);
    again.setFavourite('b', false);
    expect(again.state.data.categories.map((c) => c.favourite)).toEqual([false, false]);
  });

  it('V-C-03 starts a new category as no favourite and ignores an unknown id', async () => {
    const { store } = await open();
    store.createCategory('Focus');
    store.setFavourite('nope', true);
    expect(store.state.data.categories.map((c) => c.favourite)).toEqual([false, false, false]);
  });

  it('V-C-04 gives new categories the colours in turn', async () => {
    const { store } = await open(emptyData());
    for (let i = 0; i < COLORS.length + 1; i++) store.createCategory(`Category ${i}`);
    expect(store.state.data.categories.map((c) => c.color)).toEqual([...COLORS, COLORS[0]]);
  });

  it('V-C-04 changes the colour of one category, and ignores an unknown id', async () => {
    const { store } = await open();
    store.setCategoryColor('a', 'pink');
    store.setCategoryColor('nope', 'red');
    expect(store.state.data.categories.map((c) => c.color)).toEqual(['pink', 'blue']);
  });
});
