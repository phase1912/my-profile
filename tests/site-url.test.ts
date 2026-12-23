import { describe, expect, it } from 'vitest';
import { siteUrlFor } from '../scripts/lib/site-url';

// Criterion 5 of docs/mvp/my-profile/plans/f2-ci-deploy.md.

describe('SITE_URL rule', () => {
  it('lets a local build go without an address', () => {
    expect(siteUrlFor({})).toBeUndefined();
    expect(siteUrlFor({ DEPLOY: 'false', SITE_URL: '' })).toBeUndefined();
  });

  it('fails a deploy build without an address or with a plain http one', () => {
    expect(() => siteUrlFor({ DEPLOY: 'true' })).toThrow('SITE_URL is required when DEPLOY=true');
    expect(() => siteUrlFor({ DEPLOY: 'true', SITE_URL: 'http://a.pages.dev' })).toThrow(
      'https://',
    );
    expect(() => siteUrlFor({ DEPLOY: 'true', SITE_URL: 'not an address' })).toThrow('valid');
  });

  it('takes the origin only', () => {
    expect(siteUrlFor({ DEPLOY: 'true', SITE_URL: 'https://a.pages.dev/' })).toBe(
      'https://a.pages.dev',
    );
    expect(() => siteUrlFor({ SITE_URL: 'https://a.pages.dev/cv/' })).toThrow('origin only');
  });
});
