import { parseFeed, type ParsedFeed } from './feedParser';
import { CHANNEL_ID, feedUrl } from './model';
import type { HttpPort } from './ports';

export type ChannelInput = { kind: 'id'; id: string } | { kind: 'page'; path: string };

export class ChannelError extends Error {
  constructor(readonly code: 'notChannel' | 'notFound' | 'network') {
    super(code);
  }
}

export interface ResolvedChannel {
  id: string;
  title: string;
  /** Present if the feed was loaded on the way. */
  feed?: ParsedFeed;
}

const HOSTS = ['www.youtube.com', 'youtube.com', 'm.youtube.com'];

/** Understands /channel/UC…, /@handle, /c/name and /user/name. null for anything else. */
export function parseChannelInput(text: string): ChannelInput | null {
  const trimmed = text.trim();
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    return null;
  }
  if (!HOSTS.includes(url.hostname) || url.port || url.username || url.password) return null;
  const [first = '', second = ''] = url.pathname.split('/').slice(1);
  if (first === 'channel') return CHANNEL_ID.test(second) ? { kind: 'id', id: second } : null;
  if ((first === 'c' || first === 'user') && second) return { kind: 'page', path: `/${first}/${second}` };
  if (/^(@|%40)./i.test(first)) return { kind: 'page', path: `/${first.replace(/^%40/i, '@')}` };
  return null;
}

/** Finds the channel's id and title. Rejects with ChannelError. */
export async function resolveChannel(text: string, http: HttpPort): Promise<ResolvedChannel> {
  const input = parseChannelInput(text);
  if (!input) throw new ChannelError('notChannel');
  if (input.kind === 'page') return fromPage(input.path, http);

  const { status, body } = await get(http, feedUrl(input.id));
  if (status === 200) {
    try {
      const feed = parseFeed(body, input.id);
      return { id: input.id, title: feed.title, feed };
    } catch {
      // Not a feed: the page may still know the channel.
    }
  }
  // Channels without public videos can have no feed.
  return fromPage(`/channel/${input.id}`, http);
}

async function fromPage(path: string, http: HttpPort): Promise<ResolvedChannel> {
  const { status, body } = await get(http, `https://www.youtube.com${path}`);
  if (status === 404) throw new ChannelError('notFound');
  if (status !== 200) throw new ChannelError('network');
  // Channel pages are about 2.5 MB, so read the two tags instead of parsing everything.
  const id = /<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]{22})">/.exec(body)?.[1];
  if (!id) throw new ChannelError('notFound');
  const title = /<meta property="og:title" content="([^"]*)">/.exec(body)?.[1] ?? '';
  return { id, title: decodeEntities(title) };
}

async function get(http: HttpPort, url: string) {
  try {
    return await http.getText(url);
  } catch {
    throw new ChannelError('network');
  }
}

function decodeEntities(text: string): string {
  return new DOMParser().parseFromString(text, 'text/html').documentElement.textContent ?? '';
}
