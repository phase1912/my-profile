import { expect, test, type Page } from '@playwright/test';
import { cvFile, yearsAtBuild, type CvFile } from './cv-data';

// Criterion 1 of docs/mvp/my-profile/plans/f4-cv-page.md and the page's side of the renderer
// contract in docs/features/cv.md ("which renderer shows what"), in Chromium and WebKit. Texts
// are read with innerText, which shows a CSS case change, so stored text must keep its case.

/** The page's words the contract names, per language. */
const WORDS = {
  en: {
    path: '/cv/',
    present: 'now',
    current: 'now',
    platform: 'Platform:',
    achievements: 'Achievements:',
    years: 'years of experience',
    role: 'Full-stack developer — .NET & React',
  },
  uk: {
    path: '/uk/cv/',
    present: 'дотепер',
    current: 'зараз',
    platform: 'Платформа:',
    achievements: 'Досягнення:',
    years: 'років досвіду',
    role: 'Full-stack розробник — .NET і React',
  },
} as const;
type Words = (typeof WORDS)[keyof typeof WORDS];

/** `2026-08` → `08.2026`, `2009` → `2009`, null → the open end. */
const when = (date: string | null, words: Words): string =>
  date === null ? words.present : date.replace(/^(\d{4})-(\d{2})$/, '$2.$1');
const host = (url: string): string => new URL(url).host.replace(/^www\./, '');

/** One job as the page shows it: only what is rendered at this width, by innerText. */
interface ShownJob {
  title: string;
  period: string;
  line: string | null;
  details: string[];
  achievements: string;
  projects: { head: string; period: string | null; technologies: string; points: string[] }[];
}

/** Reads every job in one pass: dozens of separate expects outrun the test timeout. */
async function shownJobs(page: Page): Promise<ShownJob[]> {
  return page.getByTestId('cv-job').evaluateAll((articles) => {
    const seen = (el: Element | null): el is HTMLElement =>
      el instanceof HTMLElement && el.getClientRects().length > 0;
    const text = (el: Element | null): string =>
      seen(el) ? el.innerText.replace(/[ \t\r\n]+/g, ' ').trim() : '';
    const all = (root: Element, id: string): HTMLElement[] =>
      [...root.querySelectorAll(`[data-testid="${id}"]`)].filter(seen);
    return articles.map((article) => ({
      title: text(article.querySelector('h3')),
      period: text(article.querySelector('[data-testid="cv-job-period"]')),
      line: all(article, 'cv-job-line').map(text)[0] ?? null,
      details: all(article, 'cv-job-detail').map(text),
      achievements: text(article.querySelector('[data-testid="cv-achievements"]')),
      projects: [...article.querySelectorAll('[data-testid="cv-project-head"]')].map((head) => {
        const block = head.parentElement as Element;
        const period = head.querySelector('[data-testid="cv-project-period"]');
        return {
          head: text(head.querySelector('h4')),
          period: period ? text(period) : null,
          technologies: text(block.querySelector('[data-testid="cv-technologies"]')),
          points: [...block.querySelectorAll('li')].map(text),
        };
      }),
    }));
  });
}

/** Holds the jobs the page shows at `width` to the contract, field by field. */
function expectJobs(shown: ShownJob[], cv: CvFile, words: Words, phone: boolean): void {
  expect(shown).toHaveLength(cv.work.length);
  for (const [index, job] of cv.work.entries()) {
    const at = shown[index] as ShownJob;
    const sub = job.url ? host(job.url) : job.position;
    const details = [job.x.intro, job.x.platform && `${words.platform} ${job.x.platform}`].filter(
      (line): line is string => Boolean(line),
    );
    expect(at.period).toBe(`${when(job.startDate, words)} → ${when(job.endDate, words)}`);
    if (phone) {
      expect(at.title).toBe(job.name);
      expect(at.line).toBe([sub, ...details].join(' · '));
      expect(at.details).toEqual([]);
    } else {
      expect(at.title).toBe(`${job.name} · ${sub}`);
      expect(at.line).toBeNull();
      expect(at.details).toEqual(details);
    }
    expect(at.achievements).toBe(`${words.achievements} ${job.x.achievements}`);
    expect(at.projects).toHaveLength(job.x.projects.length);
    for (const [p, project] of job.x.projects.entries()) {
      const block = at.projects[p];
      const label = project.period === 'now' ? words.current : (project.period ?? null);
      expect(block?.head).toBe(project.note ? `${project.name} · ${project.note}` : project.name);
      expect(block?.period ?? null).toBe(label);
      expect(block?.technologies).toBe(project.technologies.join(' · '));
      expect(block?.points).toEqual(project.highlights);
    }
  }
}

/** The header, summary, skills, education and languages against the file. */
async function expectFrame(page: Page, cv: CvFile, words: Words, timeout = 5000): Promise<void> {
  const count = yearsAtBuild(cv.basics.x.careerStart);
  const portrait = page.getByTestId('cv-portrait');
  await expect(portrait).toHaveAttribute('alt', '');
  expect(await portrait.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  const seen = { useInnerText: true, timeout };
  await expect(page.getByTestId('cv-prompt')).toHaveText('$ cat cv.md', seen);
  await expect(page.locator('h1')).toHaveText(cv.basics.name, seen);
  await expect(page.getByTestId('cv-role')).toHaveText(words.role, seen);
  await expect(page.getByTestId('cv-meta')).toHaveText(
    `${cv.basics.location.country} · ${count} ${words.years}`,
    seen,
  );
  await expect(page.getByTestId('cv-summary-text')).toHaveText(
    cv.basics.summary.replace('{years}', String(count)),
    seen,
  );
  const skills = await page
    .locator('[data-testid^="cv-skill-"]')
    .evaluateAll((rows) =>
      rows.map((row) =>
        ['dt', 'dd'].map((tag) => (row.querySelector(tag) as HTMLElement | null)?.innerText),
      ),
    );
  expect(skills).toEqual(cv.skills.map((group) => [group.name, group.keywords.join(', ')]));
  const inner = (id: string): Promise<string[]> =>
    page
      .getByTestId(id)
      .evaluateAll((items) => items.map((item) => (item as HTMLElement).innerText));
  expect(await inner('cv-education-title')).toEqual(
    cv.education.map((entry) => `${entry.institution} — ${entry.area}`),
  );
  expect(await inner('cv-education-line')).toEqual(
    cv.education.map((entry) =>
      [
        entry.studyType,
        `${when(entry.startDate, words)} → ${when(entry.endDate, words)}`,
        entry.location,
        entry.x?.note,
      ]
        .filter(Boolean)
        .join(' · '),
    ),
  );
  const languages = await page
    .locator('[data-testid^="cv-language-"]')
    .evaluateAll((items) => items.map((item) => (item as HTMLElement).innerText));
  for (const [index, language] of cv.languages.entries()) {
    expect(languages[index]).toContain(language.language);
    expect(languages[index]).toContain(language.fluency);
  }
}

test('MP-CV-01 MP-CV-04 MP-CV-05 MP-CV-08 MP-CV-09 MP-CV-10 the whole CV renders in each language (criterion 1)', async ({
  page,
}) => {
  test.setTimeout(90_000);
  for (const [locale, words] of Object.entries(WORDS) as ['en' | 'uk', Words][]) {
    const cv = cvFile(locale);
    for (const width of [375, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(words.path);
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      await expectFrame(page, cv, words);
      expectJobs(await shownJobs(page), cv, words, width < 768);
    }
  }
});

test('MP-CV-05 MP-CV-09 the renderer contract fails when a field goes missing', async ({
  page,
}) => {
  // The checks above must not pass a page that drops a field: each case removes one rendered
  // piece in the browser and expects the comparison to fail.
  const cv = cvFile('en');
  const cases = [
    ['[data-testid="cv-job-detail"]', 'the intro or platform line'],
    ['[data-testid="cv-project-period"]', "a project's period"],
    ['[data-testid="cv-project-head"] h4 > span', "a project's note"],
    ['[data-testid="cv-job-sub"]', 'the position'],
    ['[data-testid="cv-achievements"] > strong', 'the Achievements label'],
  ] as const;
  await page.setViewportSize({ width: 1280, height: 900 });
  for (const [selector, what] of cases) {
    await page.goto('/cv/');
    await page
      .locator(selector)
      .first()
      .evaluate((el) => el.remove());
    const shown = await shownJobs(page);
    expect(() => expectJobs(shown, cv, WORDS.en, false), what).toThrow();
  }
  await page.goto('/cv/');
  await page.setViewportSize({ width: 375, height: 900 });
  await page
    .getByTestId('cv-job-line')
    .first()
    .evaluate((el) => el.remove());
  const phone = await shownJobs(page);
  expect(() => expectJobs(phone, cv, WORDS.en, true), 'the phone line').toThrow();
  await page.goto('/cv/');
  await page
    .getByTestId('cv-education-line')
    .first()
    .evaluate((el) => el.remove());
  await expect(expectFrame(page, cv, WORDS.en, 500), 'the education line').rejects.toThrow();
  await page.goto('/cv/');
  await page.addStyleTag({ content: '.case-test { text-transform: uppercase }' });
  await page
    .getByTestId('cv-achievements')
    .first()
    .evaluate((el) => el.classList.add('case-test'));
  const upper = await shownJobs(page);
  expect(() => expectJobs(upper, cv, WORDS.en, true), 'a CSS case change').toThrow();
  for (const target of ['cv-summary-text', 'cv-role', 'cv-skill-tools']) {
    await page.goto('/cv/');
    await page.addStyleTag({ content: '.case-test { text-transform: uppercase }' });
    await page.getByTestId(target).evaluate((el) => el.classList.add('case-test'));
    await expect(
      expectFrame(page, cv, WORDS.en, 500),
      `a CSS case change on ${target}`,
    ).rejects.toThrow();
  }
});
