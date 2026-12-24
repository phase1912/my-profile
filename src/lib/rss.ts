/**
 * RSS 2.0, written by hand (MP-POST-08): one `channel` with one `item` per post, every text
 * escaped, every address absolute. No dependency: the format is small and the output is read
 * back by tests. Plain module (no `astro:*`).
 */

/** One item: the post's title, address, day and lead. */
export interface FeedItem {
  title: string;
  link: string;
  date: Date;
  lead: string;
}

/** The channel: its own words and address, its language and its items, newest first. */
export interface FeedChannel {
  title: string;
  description: string;
  /** The page the feed belongs to: the writing index. */
  link: string;
  /** The feed's own address, for `atom:link rel="self"`. */
  self: string;
  language: string;
  items: readonly FeedItem[];
}

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};

/** XML text: the five markup characters escaped, characters XML 1.0 forbids dropped. */
export function xmlEscape(text: string): string {
  return text
    .replace(/\p{Cc}|[\uFFFE\uFFFF]/gu, (char) => ('\t\n\r'.includes(char) ? char : ''))
    .replace(/[&<>"']/g, (char) => ESCAPES[char] ?? char);
}

const item = (entry: FeedItem): string =>
  [
    '    <item>',
    `      <title>${xmlEscape(entry.title)}</title>`,
    `      <link>${xmlEscape(entry.link)}</link>`,
    `      <guid isPermaLink="true">${xmlEscape(entry.link)}</guid>`,
    `      <pubDate>${entry.date.toUTCString()}</pubDate>`,
    `      <description>${xmlEscape(entry.lead)}</description>`,
    '    </item>',
  ].join('\n');

/** The feed's document. `lastBuildDate` is the newest item's day, so a rebuild changes nothing. */
export function rssFeed(channel: FeedChannel): string {
  const newest = channel.items[0];
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    `    <title>${xmlEscape(channel.title)}</title>`,
    `    <link>${xmlEscape(channel.link)}</link>`,
    `    <description>${xmlEscape(channel.description)}</description>`,
    `    <language>${xmlEscape(channel.language)}</language>`,
    `    <atom:link href="${xmlEscape(channel.self)}" rel="self" type="application/rss+xml" />`,
    ...(newest ? [`    <lastBuildDate>${newest.date.toUTCString()}</lastBuildDate>`] : []),
    ...channel.items.map(item),
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');
}
