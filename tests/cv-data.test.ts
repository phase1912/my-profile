import { describe, expect, it } from 'vitest';
import { getCv, parseCv, yearsOfExperience, YEARS_TOKEN, type Cv } from '../src/lib/cv';
import { locales } from '../src/i18n';
import { PDF_CV } from './fixtures/cv-pdf';
import { PLAN_DAY, rawCv } from './cv-helpers';

// Criteria 3, 6, 8 and 9 of docs/mvp/my-profile/plans/f3-cv-data.md.

/** `2026-08` → `08.2026`, `2009` → `2009`: dates as the PDF prints them. */
const pdfDate = (date: string | null): string =>
  date === null ? 'Present' : date.split('-').reverse().join('.');

/** The data of one job written the way the PDF artboards print it. */
function asPdfJob(job: Cv['work'][number]) {
  return {
    employer: job.url ? `${job.name} · ${new URL(job.url).host}` : job.name,
    position: job.position,
    period: `${pdfDate(job.startDate)} - ${pdfDate(job.endDate)}`,
    projects: job.x.projects.map((p) => ({
      title: [p.name, p.note && `(${p.note})`, p.period === 'now' && '(current)']
        .filter(Boolean)
        .join(' '),
      technologies: p.technologies.join(', '),
      highlights: p.highlights,
    })),
    achievements: job.x.achievements,
  };
}

/** The PDF's skill lines and the data's groups they are made of. */
const PDF_SKILL_GROUPS: Record<string, string[]> = {
  'Programming Languages': ['languages'],
  'Frameworks and Libraries': ['back-end', 'front-end'],
  AI: ['ai'],
  'Cloud and DevOps': ['cloud-devops'],
  Tools: ['tools'],
  'Markup and styling': ['markup'],
  Databases: ['databases'],
};

describe('criterion 3 · MP-CV-05, 08, 09, 10 · the English file says what PDF-1..4 say', () => {
  const cv = getCv('en', PLAN_DAY);

  it('name, role, e-mail, profiles and summary', () => {
    expect(cv.basics.name.toUpperCase()).toBe(PDF_CV.name);
    expect(cv.basics.label).toBe(PDF_CV.label);
    expect(PDF_CV.contacts).toContain(cv.basics.email);
    for (const profile of cv.basics.profiles) {
      expect(PDF_CV.contacts).toContain(profile.url.replace(/^https:\/\/(www\.)?/, ''));
    }
    expect(cv.basics.summary).toBe(PDF_CV.summary);
  });

  it('every employer, role, period, project, technology list, point and achievement', () => {
    expect(cv.work.map(asPdfJob)).toEqual(
      PDF_CV.jobs.map(({ employer, position, period, projects, achievements }) => ({
        employer,
        position,
        period,
        projects,
        achievements,
      })),
    );
  });

  it('the platform line, as PDF-2 prints it with its label; the PDF shows no intro line', () => {
    const printed = cv.work.map((job) => job.x.platform && `Platform: ${job.x.platform}`);
    expect(printed).toEqual(PDF_CV.jobs.map((job) => ('summary' in job ? job.summary : undefined)));
    expect(cv.work[0]?.x.intro).toBe(
      'Two products of my own, built alone end to end: product, design, back end, front end, mobile builds, infrastructure and store releases.',
    );
  });

  it('every skill line, in the order of each line', () => {
    const groups = new Map(cv.skills.map((g) => [g.id, g]));
    const lines = PDF_CV.skills.map(([label]) => [
      label,
      (PDF_SKILL_GROUPS[label] ?? []).flatMap((id) => groups.get(id)?.keywords ?? []).join(', '),
    ]);
    expect(lines).toEqual(PDF_CV.skills);
    for (const [label, ids] of Object.entries(PDF_SKILL_GROUPS)) {
      if (ids.length === 1) expect(groups.get(ids[0] ?? '')?.name).toBe(label);
    }
    expect(new Set(Object.values(PDF_SKILL_GROUPS).flat())).toEqual(new Set(groups.keys()));
  });

  it('every language with its level', () => {
    const line = cv.languages.map((l) => `${l.language} - ${l.fluency}`).join(', ');
    expect(line).toBe(PDF_CV.languages);
  });

  it('every education entry', () => {
    const entries = cv.education.map((e) => [
      `${e.institution} ${e.location}`,
      [
        [e.studyType, e.area].filter(Boolean).join(' in '),
        e.x?.note,
        `${pdfDate(e.startDate)} - ${pdfDate(e.endDate)}`,
      ]
        .filter(Boolean)
        .join(' · ')
        .replace(/ · (\S+ - \S+)$/, ' $1'),
    ]);
    expect(entries).toEqual(PDF_CV.education);
  });
});

describe('criterion 6 · MP-CV-01 · years of experience are computed', () => {
  const cv = getCv('en', PLAN_DAY);

  it('is 7 on 2026-12-23 and grows on its own each December', () => {
    expect(cv.basics.x.careerStart).toBe('2019-12');
    expect(yearsOfExperience(cv, PLAN_DAY)).toBe(7);
    expect(yearsOfExperience(cv, new Date('2027-11-30T23:00:00Z'))).toBe(7);
    expect(yearsOfExperience(cv, new Date('2027-12-01T00:00:00Z'))).toBe(8);
    expect(yearsOfExperience(cv, new Date('2019-01-01T00:00:00Z'))).toBe(0);
  });

  for (const locale of locales) {
    it(`${locale}: the summary carries the computed number, never a written one`, () => {
      const raw = (rawCv(locale) as { basics: { summary: string } }).basics.summary;
      expect(raw.split(YEARS_TOKEN)).toHaveLength(2);
      expect(raw).not.toMatch(/\d/);
      expect(getCv(locale, PLAN_DAY).basics.summary).toMatch(/\b7\b/);
      expect(getCv(locale, new Date('2027-12-01T00:00:00Z')).basics.summary).toMatch(/\b8\b/);
    });
  }
});

describe('criterion 8 · MP-CV-12 · lastModified is a valid ISO date', () => {
  for (const locale of locales) {
    it(`${locale}: exposed by the loader, a real day and not in the future`, () => {
      const { lastModified } = getCv(locale).meta;
      const day = new Date(`${lastModified}T00:00:00Z`);
      expect(day.toISOString().slice(0, 10)).toBe(lastModified);
      // A date typed in Poland just after midnight is still "today" there while UTC lags behind.
      const oneDay = 24 * 60 * 60 * 1000;
      expect(day.getTime()).toBeLessThanOrEqual(Date.now() + oneDay);
      expect(lastModified).toBe(getCv('en').meta.lastModified);
    });
  }

  it('rejects a day that does not exist or is not ISO', () => {
    for (const bad of ['2026-02-30', '2026-13-01', '23.12.2026', '2026-12-23T10:00:00Z']) {
      const data = { ...rawCv('en'), meta: { lastModified: bad } };
      expect(() => parseCv(data, PLAN_DAY), bad).toThrow(/meta\.lastModified: /);
    }
  });
});

describe('criterion 9 · MP-CV-09 · Woolf', () => {
  it('English: MSc Computer Science, 2024-09 to now, thesis and pending degree', () => {
    expect(getCv('en', PLAN_DAY).education[0]).toEqual({
      institution: 'Woolf',
      area: 'Computer Science',
      studyType: 'Master of Science',
      startDate: '2024-09',
      endDate: null,
      location: 'Remote',
      x: { note: 'thesis: Budget Planner · degree pending' },
    });
  });

  it('Ukrainian: the same entry and its note in Ukrainian', () => {
    const woolf = getCv('uk', PLAN_DAY).education[0];
    expect(woolf).toMatchObject({ institution: 'Woolf', startDate: '2024-09', endDate: null });
    expect(woolf?.studyType).toContain('MSc');
    expect(woolf?.x?.note).toBe('магістерська робота: Budget Planner · диплом ще не отримано');
  });
});
