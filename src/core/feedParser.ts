import { VIDEO_ID, type Video } from './model';

export interface ParsedFeed {
  title: string;
  videos: Video[];
}

const ATOM = 'http://www.w3.org/2005/Atom';
const YOUTUBE = 'http://www.youtube.com/xml/schemas/2015';
const MEDIA = 'http://search.yahoo.com/mrss/';

/** null unless the text is a whole number. */
const wholeNumber = (text: string | null | undefined) => (text && /^\d{1,15}$/.test(text) ? Number(text) : null);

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
    const group = child(entry, 'group', MEDIA);
    const community = group && child(group, 'community', MEDIA);
    videos.push({
      id,
      channelId,
      title: child(entry, 'title')?.textContent?.trim() ?? '',
      published: published.toISOString(),
      // YouTube links Shorts to /shorts/<id> and other videos to /watch?v=<id>.
      isShort: child(entry, 'link')?.getAttribute('href')?.includes('/shorts/') ?? false,
      views: wholeNumber(community && child(community, 'statistics', MEDIA)?.getAttribute('views')),
      // The number of ratings, which is the number of likes since YouTube stopped counting dislikes here.
      likes: wholeNumber(community && child(community, 'starRating', MEDIA)?.getAttribute('count')),
    });
  }
  return { title: child(root, 'title')?.textContent?.trim() ?? '', videos };
}
