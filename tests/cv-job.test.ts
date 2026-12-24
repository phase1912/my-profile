import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import CvJob from '../src/components/cv/CvJob.astro';
import type { CvJob as Job } from '../src/lib/cv';

/** A job that has both an intro and a platform: neither data file has one today. */
const job: Job = {
  name: 'Example employer',
  position: 'Full Stack Developer',
  startDate: '2024-01',
  endDate: null,
  x: {
    intro: 'An intro line about the work.',
    platform: 'A platform — what it does',
    projects: [{ id: 'one', name: 'One', technologies: ['C#'], highlights: ['A point'] }],
    achievements: 'shipped it.',
  },
};

/** The text of every element carrying `data-testid="<id>"` in `html`. */
const byTestId = (html: string, id: string): string[] =>
  [...html.matchAll(new RegExp(`data-testid="${id}"[^>]*>([^<]*)<`, 'g'))].map((match) =>
    (match[1] ?? '').replace(/\s+/g, ' ').trim(),
  );

describe('CvJob (MP-CV-05)', () => {
  it('shows both the intro and the platform when a job has both', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(CvJob, { props: { locale: 'en', job } });
    expect(byTestId(html, 'cv-job-detail')).toEqual([
      'An intro line about the work.',
      'Platform: A platform — what it does',
    ]);
    expect(byTestId(html, 'cv-job-line')).toEqual([
      'Full Stack Developer · An intro line about the work. · Platform: A platform — what it does',
    ]);
  });

  it('words the platform label in Ukrainian', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(CvJob, { props: { locale: 'uk', job } });
    expect(byTestId(html, 'cv-job-detail')[1]).toBe('Платформа: A platform — what it does');
  });
});
