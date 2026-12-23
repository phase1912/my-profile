import { globSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { parseCv } from '../src/lib/cv';
import { cvSchema } from '../src/lib/cv-schema';
import { locales } from '../src/i18n';
import { PLAN_DAY, rawCv } from './cv-helpers';

// `astro:content` exists only inside Astro; the collection's definition is all this file needs.
vi.mock('astro:content', () => ({ defineCollection: <T>(collection: T): T => collection }));

// Criterion 1 of docs/mvp/my-profile/plans/f3-cv-data.md (MP-CV-16).

type Loose = {
  basics: Record<string, unknown> & { profiles: Record<string, unknown>[] };
  work: (Record<string, unknown> & { x: { projects: object[] } })[];
  education: Record<string, unknown>[];
};

/** One language's file with `change` applied, parsed; the error text when it fails. */
function failureOf(locale: (typeof locales)[number], change: (cv: Loose) => void): string {
  const data = rawCv(locale) as unknown as Loose;
  change(data);
  try {
    parseCv(data, PLAN_DAY);
    return '';
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

describe('criterion 1 · MP-CV-16 · a wrong or missing field fails naming its path', () => {
  for (const locale of locales) {
    it(`${locale}: the file on disk passes the schema`, () => {
      expect(cvSchema.safeParse(rawCv(locale)).success).toBe(true);
    });

    it(`${locale}: a missing field, a wrong type and an unknown field are named`, () => {
      const message = failureOf(locale, (cv) => {
        delete cv.work[1]?.['position'];
        if (cv.work[0]) cv.work[0]['startDate'] = 202608;
        cv.basics['phone'] = '000';
      });
      expect(message).toMatch(/work\.1\.position: /);
      expect(message).toMatch(/work\.0\.startDate: /);
      expect(message).toMatch(/basics: .*phone/);
    });
  }

  it('rejects a date that is not YYYY-MM, an empty point and an unknown period', () => {
    const message = failureOf('en', (cv) => {
      const job = cv.work[2];
      if (!job) throw new Error('fixture: the third job is missing');
      job['endDate'] = '02.2025';
      job.x.projects[0] = { ...job.x.projects[0], highlights: ['  '], period: 'soon' };
    });
    expect(message).toMatch(/work\.2\.endDate: expected YYYY-MM/);
    expect(message).toMatch(/work\.2\.x\.projects\.0\.highlights\.0: /);
    expect(message).toMatch(/work\.2\.x\.projects\.0\.period: /);
  });

  it('accepts only https links: no http, javascript: or data:', () => {
    for (const bad of ['http://example.com', 'javascript:alert(1)', 'data:text/html,hi']) {
      const message = failureOf('en', (cv) => {
        if (cv.basics.profiles[0]) cv.basics.profiles[0]['url'] = bad;
        if (cv.work[0]) cv.work[0]['url'] = bad;
      });
      expect(message, bad).toMatch(/basics\.profiles\.0\.url: expected an https:\/\/ address/);
      expect(message, bad).toMatch(/work\.0\.url: expected an https:\/\/ address/);
    }
  });

  it('rejects an end before its start, in work and in education', () => {
    const message = failureOf('uk', (cv) => {
      if (cv.work[3]) cv.work[3]['endDate'] = '2002-08';
      if (cv.education[2]) cv.education[2]['endDate'] = '2008';
    });
    expect(message).toMatch(/work\.3\.endDate: ends before it starts/);
    expect(message).toMatch(/education\.2\.endDate: ends before it starts/);
    const sameYear = failureOf('en', (cv) => {
      if (cv.education[1]) cv.education[1]['endDate'] = '2019';
    });
    expect(sameYear).toBe('');
  });

  it('the content collection reads both files with the same schema object', async () => {
    const { collections, CV_FILES } = await import('../src/content.config');
    expect(collections.cv.schema).toBe(cvSchema);
    expect(globSync(CV_FILES.pattern, { cwd: CV_FILES.base }).sort()).toEqual(
      locales.map((locale) => `${locale}.json`),
    );
  });
});
