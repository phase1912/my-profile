/** The variables the build reads: `DEPLOY` (set by the deploy job) and `SITE_URL`. */
export interface BuildEnv {
  DEPLOY?: string | undefined;
  SITE_URL?: string | undefined;
}

/**
 * The site's public address for the build, or undefined for a local build without one.
 * A deploy build (`DEPLOY=true`) must have an https `SITE_URL` that is a bare origin, so
 * every page's `canonical` and `hreflang` links are absolute; a local build works without
 * it. Throws with a message naming the fix when the address is missing or unusable.
 */
export function siteUrlFor(env: BuildEnv): string | undefined {
  const raw = env.SITE_URL?.trim() ?? '';
  const deploy = env.DEPLOY === 'true';
  if (raw === '') {
    if (deploy)
      throw new Error('SITE_URL is required when DEPLOY=true (e.g. https://name.pages.dev)');
    return undefined;
  }
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('SITE_URL is not a valid address');
  }
  if (deploy && url.protocol !== 'https:') {
    throw new Error('SITE_URL must start with https:// for a deploy build');
  }
  if (url.pathname !== '/' || url.search !== '' || url.hash !== '') {
    throw new Error('SITE_URL must be the site origin only, without a path, query or anchor');
  }
  return url.origin;
}
