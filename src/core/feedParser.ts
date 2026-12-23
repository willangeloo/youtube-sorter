import { VIDEO_ID, type Video } from './model';

export interface ParsedFeed {
  title: string;
  videos: Video[];
}

const ATOM = 'http://www.w3.org/2005/Atom';
const YOUTUBE = 'http://www.youtube.com/xml/schemas/2015';

/** Parses a channel's Atom feed. Throws if the text is not one. */
export function parseFeed(xml: string, channelId: string): ParsedFeed {
  const root = new DOMParser().parseFromString(xml, 'text/xml').documentElement;
  if (root.localName !== 'feed' || root.getElementsByTagName('parsererror').length > 0) {
    throw new Error('not a feed');
  }
  const child = (parent: Element, name: string, namespace = ATOM) =>
    [...parent.children].find((e) => e.localName === name && e.namespaceURI === namespace);

  const videos: Video[] = [];
  for (const entry of root.getElementsByTagNameNS(ATOM, 'entry')) {
    const id = child(entry, 'videoId', YOUTUBE)?.textContent?.trim() ?? '';
    const published = new Date(child(entry, 'published')?.textContent ?? '');
    if (!VIDEO_ID.test(id) || Number.isNaN(published.getTime())) continue;
    videos.push({
      id,
      channelId,
      title: child(entry, 'title')?.textContent?.trim() ?? '',
      published: published.toISOString(),
      // YouTube links Shorts to /shorts/<id> and other videos to /watch?v=<id>.
      isShort: child(entry, 'link')?.getAttribute('href')?.includes('/shorts/') ?? false,
    });
  }
  return { title: child(root, 'title')?.textContent?.trim() ?? '', videos };
}
