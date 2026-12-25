import { describe, expect, it, vi } from 'vitest';
import { parseChannelInput, resolveChannel } from '../../src/core/channelResolver';
import { feedUrl } from '../../src/core/model';
import { AppStore } from '../../src/core/store';
import { COOK, GAMES, SPORT, STUDY, fakePorts } from './helpers';

const page = (id: string, title: string) =>
  `<link rel="canonical" href="https://www.youtube.com/channel/${id}"><meta property="og:title" content="${title}">`;

async function open() {
  const fake = fakePorts();
  const store = new AppStore(fake.ports);
  await store.init();
  return { ...fake, store };
}

describe('adding by /channel/ URL', () => {
  it('Y-Y1-01 adds the channel with its title and loads only its feed', async () => {
    const { store, requests } = await open();
    const result = await store.addChannel(`https://www.youtube.com/channel/${STUDY}`);
    expect(result).toEqual({ added: true, title: 'Quiet Study Room' });
    expect(store.state.data.channels).toEqual([{ id: STUDY, title: 'Quiet Study Room', categoryIds: [] }]);
    await vi.waitFor(() => expect(store.state.cache.feeds[STUDY]?.videos).toHaveLength(6));
    expect(new Set(requests)).toEqual(new Set([feedUrl(STUDY)]));
  });

  it.each([
    `  https://www.youtube.com/channel/${STUDY}  `,
    `youtube.com/channel/${STUDY}`,
    `https://m.youtube.com/channel/${STUDY}/videos`,
    `https://www.youtube.com/channel/${STUDY}?si=abc`,
  ])('Y-Y1-01 accepts the variant %s', (text) => {
    expect(parseChannelInput(text)).toEqual({ kind: 'id', id: STUDY });
  });

  it('Y-Y1-01 tries the channel page when the feed of the id is 404', async () => {
    const { ports, answers } = fakePorts();
    answers.set(feedUrl(STUDY), { status: 404, body: '' });
    answers.set(`https://www.youtube.com/channel/${STUDY}`, { status: 200, body: page(STUDY, 'No Uploads Yet') });
    await expect(resolveChannel(`youtube.com/channel/${STUDY}`, ports.http)).resolves.toMatchObject({
      id: STUDY,
      title: 'No Uploads Yet',
    });
  });
});

describe('adding by handle or name', () => {
  it.each([
    ['https://www.youtube.com/@study', '/@study', STUDY],
    ['youtube.com/c/sport/videos', '/c/sport', SPORT],
    ['https://m.youtube.com/user/games?si=abc', '/user/games', GAMES],
  ])('Y-Y1-02 finds the channel id behind %s', async (url, path, id) => {
    expect(parseChannelInput(url)).toEqual({ kind: 'page', path });
    const { store } = await open();
    await expect(store.addChannel(url)).resolves.toMatchObject({ added: true });
    expect(store.state.data.channels.map((c) => c.id)).toEqual([id]);
  });

  it('Y-Y1-02 takes the canonical link, not other channel links on the page', async () => {
    const { ports } = fakePorts();
    await expect(resolveChannel('youtube.com/@cook', ports.http)).resolves.toMatchObject({
      id: COOK,
      title: 'Slow Kitchen',
    });
  });
});

describe('refusals', () => {
  it.each([
    '',
    '   ',
    'hello',
    'https://www.youtube.com/',
    'https://www.youtube.com/watch?v=cook1_fixtu',
    'https://www.youtube.com/playlist?list=PLabc',
    'https://www.youtube.com/shorts/cook2_fixtu',
    'https://youtu.be/cook1_fixtu',
    'https://example.com/@study',
    'https://youtube.com.evil.example/@study',
    `https://evil.example/channel/${STUDY}`,
  ])('Y-Y1-03 refuses "%s" without any request', async (text) => {
    expect(parseChannelInput(text)).toBeNull();
    const { store, requests } = await open();
    await expect(store.addChannel(text)).rejects.toMatchObject({ code: 'notChannel' });
    expect(store.state.data.channels).toEqual([]);
    expect(requests).toEqual([]);
  });

  it.each([
    ['an unknown handle', 'youtube.com/@nobody', 'notFound'],
    ['an unknown channel id', 'youtube.com/channel/UCmissing000000000000000', 'notFound'],
    ['a page without a canonical channel link', 'youtube.com/@bare', 'notFound'],
    ['no network', 'youtube.com/@study', 'network'],
  ])('Y-Y1-03 refuses %s and adds nothing', async (_, text, code) => {
    const { store, answers, control } = await open();
    answers.set('https://www.youtube.com/@bare', {
      status: 200,
      body: `<a href="/channel/${STUDY}">other</a>`,
    });
    control.offline = code === 'network';
    await expect(store.addChannel(text)).rejects.toMatchObject({ name: 'Error', code });
    expect(store.state.data.channels).toEqual([]);
  });
});
