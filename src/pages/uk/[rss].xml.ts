/**
 * `/uk/rss.xml`, the Ukrainian posts as RSS 2.0, only when the build has a Ukrainian post
 * (`../[rss].xml.ts`).
 */
import type { APIRoute } from 'astro';
import { feedFor, feedPaths } from '../../lib/post-feed';

export const getStaticPaths = feedPaths('uk');

export const GET: APIRoute = async ({ site }) =>
  new Response(await feedFor('uk', site), {
    headers: { 'content-type': 'application/rss+xml; charset=utf-8' },
  });
