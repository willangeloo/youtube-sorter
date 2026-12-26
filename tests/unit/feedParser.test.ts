import { describe, expect, it } from 'vitest';
import { parseFeed } from '../../src/core/feedParser';
import { fixture, SPORT, STUDY, WORLD } from './helpers';

const read = (id: string) => parseFeed(fixture(`youtube/feeds/${id}.xml`), id);

describe('feed parser', () => {
  it('Y-Y3-01 reads the channel title and every video of a feed', () => {
    const feed = read(STUDY);
    expect(feed.title).toBe('Quiet Study Room');
    expect(feed.videos).toHaveLength(6);
    expect(feed.videos[0]).toMatchObject({
      id: 'study1_fixt',
      channelId: STUDY,
      title: 'Two hours of rain for reading',
      isShort: false,
    });
    expect(Date.parse(feed.videos[0]?.published ?? '')).toBe(Date.parse('2026-12-20T08:00:00Z'));
  });

  it('V-V-01 reads views and likes', () => {
    const [first] = read(STUDY).videos;
    expect(first).toMatchObject({ views: 3400000, likes: 1200 });
    expect(read(SPORT).videos[0]).toMatchObject({ views: 5600, likes: 89 });
  });

  it('V-V-01 gives null, never 0, for a number YouTube does not give', () => {
    const numbers = read(STUDY).videos.map((v) => [v.views, v.likes]);
    expect(numbers[1]).toEqual([999, null]);
    expect(numbers[2]).toEqual([null, 45]);
    expect(numbers[4]).toEqual([null, null]);
    expect(read(WORLD).videos.every((v) => v.views === null && v.likes === null)).toBe(true);
  });

  it('V-V-01 gives null for a malformed number', () => {
    expect(read(STUDY).videos[3]).toMatchObject({ views: null, likes: 7 });
    const xml = fixture(`youtube/feeds/${STUDY}.xml`).replace('views="3400000"', 'views=""').replace('count="1200"', 'count="-1"');
    expect(parseFeed(xml, STUDY).videos[0]).toMatchObject({ views: null, likes: null });
  });

  it('Y-Y7-01 marks only the videos whose link is /shorts/ as Shorts', () => {
    expect(read(STUDY).videos.filter((v) => v.isShort).map((v) => v.id)).toEqual(['study3_fixt']);
  });

  it('Y-Y3-08 decodes entities and keeps accents, emoji and right-to-left text', () => {
    const feed = read(WORLD);
    expect(feed.title).toBe('Café Ñandú ☕');
    expect(feed.videos.map((v) => v.title)).toEqual([
      'Tom & Jerry\'s "best" café <3',
      'Receita de pão de queijo 🧀 com café',
      'مرحبا بالعالم: جولة في السوق',
      'שלום עולם',
      '日本の朝ごはん',
      'Müsli für Anfänger',
    ]);
  });

  it('Y-Y3-08 decodes entities only once', () => {
    const xml = fixture(`youtube/feeds/${STUDY}.xml`).replaceAll('How to take better notes', 'Writing &amp;amp; in HTML');
    expect(parseFeed(xml, STUDY).videos[1]?.title).toBe('Writing &amp; in HTML');
  });

  it.each([
    ['an HTML page', '<!doctype html><html><head><title>Oops</title></head><body></body></html>'],
    ['truncated XML', '<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Half'],
    ['empty text', ''],
  ])('Y-Y3-08 throws on %s instead of showing garbled titles', (_name, text) => {
    // The stub also throws, so require that the error is not the stub's.
    let error: unknown;
    try {
      parseFeed(text, STUDY);
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).not.toContain('not implemented');
  });
});
