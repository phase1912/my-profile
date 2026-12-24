/**
 * `/rss.xml`, the English posts as RSS 2.0 (MP-POST-08), written only when the build has an
 * English post: with none `feedPaths` is empty and no file exists (MP-HOME-16). `/uk/rss.xml`
 * is its twin.
 */
import type { APIRoute } from 'astro';
import { feedFor, feedPaths } from '../lib/post-feed';

export const getStaticPaths = feedPaths('en');

export const GET: APIRoute = async ({ site }) =>
  new Response(await feedFor('en', site), {
    headers: { 'content-type': 'application/rss+xml; charset=utf-8' },
  });
