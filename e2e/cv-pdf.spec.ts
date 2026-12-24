import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { siteHost } from '../src/lib/cv-pdf';
import { listFiles } from '../scripts/lib/files';
import { embeddedFontProblems, embeddedFonts } from '../scripts/lib/pdf-fonts';
import { readPdf, readPdfInfo, readPdfLinks, readPdfOutline } from '../scripts/lib/pdf-text';
import { siteUrlFor } from '../scripts/lib/site-url';
import { covered, stackRanges } from '../scripts/lib/font-coverage';
import { cvFile, yearsAtBuild } from './cv-data';
import { allLines, expectOriginalLayout, expectWholeBlocks } from './cv-pdf-checks';
import { approvedEnglishText, builtPdf, compact, PHONE } from './cv-pdf-data';

// One test per acceptance criterion of docs/mvp/my-profile/plans/f5-cv-pdf.md, named by its
// inventory ids. Criterion 6 is in cv-pdf-private.spec.ts, 7 (the ↓ cv.pdf button, Chromium
// and WebKit) in cv-pdf-button.spec.ts, 8 in tests/check-content.test.ts; 9 and 10 are the
// CI run itself. The PDFs are files of the build: read once, in Chromium's run.
test.skip(({ browserName }) => browserName !== 'chromium', 'files of the build: read once');

const LOCALES = ['en', 'uk'] as const;
/** The site's address in the contacts line: the build's SITE_URL host, or none. */
const SITE_URL = siteUrlFor(process.env);
const HOST = siteHost(SITE_URL);
/** What the template's text font covers without the symbols face. */
const nunito = stackRanges(readFileSync('src/styles/cv-pdf.css', 'utf8'), ['Nunito Sans']);

test('MP-PDF-04 MP-PDF-07 both A4 PDFs exist with text, tags, bookmarks and only the approved embedded fonts; no template is left (criterion 1)', async ({
  request,
}) => {
  for (const locale of LOCALES) {
    const pdf = builtPdf(locale);
    const pages = await readPdf(pdf);
    expect(pages.length, `${locale}: four or five pages`).toBeGreaterThanOrEqual(4);
    expect(pages.length).toBeLessThanOrEqual(5);
    expect(allLines(pages).length, 'selectable text').toBeGreaterThan(150);
    const raw = pdf.toString('latin1');
    expect(embeddedFontProblems(pdf), 'no fallback, Type3 or unembedded font').toEqual([]);
    const fonts = embeddedFonts(pdf);
    for (const [face, wanted] of [
      [/^NunitoSans.*-SemiBold$/, 'the medium heads'],
      [/^NunitoSans.*-Black$/, 'the black name'],
      [/^PlayfairDisplay-Bold$/, 'the title'],
    ] as const) {
      expect(
        fonts.some((name) => face.test(name)),
        wanted,
      ).toBe(true);
    }
    // Noto Sans Symbols only for a character Nunito Sans lacks (→ today), and then it must be in.
    const text = allLines(pages)
      .map((line) => line.text)
      .join('');
    const needsSymbols = [...text].some((char) => char.trim() !== '' && !covered(nunito, char));
    expect(
      fonts.some((name) => name.startsWith('NotoSansSymbols-')),
      'the symbols face',
    ).toBe(needsSymbols);
    expect(raw, 'tagged').toContain('/StructTreeRoot');
    expect(raw).toMatch(/\/Marked true/);
    expect(raw).toContain(`/Lang (${locale})`);
    expect(await readPdfInfo(pdf)).toEqual({
      title: locale === 'en' ? 'CV — Bohdan Razhyk' : 'Резюме — Богдан Ражик',
      author: cvFile(locale).basics.name,
    });
  }
  expect(existsSync('dist/_print'), 'the templates are deleted').toBe(false);
  const files = listFiles('dist', process.cwd());
  expect(files.filter((file) => /nunito|playfair|noto-sans|_print/i.test(file))).toEqual([]);
  for (const file of files.filter((path) => /\.(html|css|js)$/.test(path))) {
    expect(readFileSync(file, 'utf8'), `${file}: nothing of the templates`).not.toMatch(
      /_print|pdf-name|--pdf-ink|Nunito Sans/,
    );
  }
  for (const path of ['/_print/cv-en/', '/_print/cv-uk/']) {
    expect((await request.get(path)).status(), path).toBe(404);
  }
});

test('MP-PDF-02 MP-PDF-03 the English PDF is the approved CV, in order, with no phone (criterion 2)', async () => {
  const pdf = builtPdf('en');
  const lines = allLines(await readPdf(pdf)).map((line) => line.text);
  const years = yearsAtBuild(cvFile('en').basics.x.careerStart);
  // The contacts line (third) names the build's site only when it has one (decision D4).
  const expected = approvedEnglishText().map((text, index) =>
    (index === 2 ? text.replace(/ · gaurastudio\.com$/, HOST ? ` · ${HOST}` : '') : text).replace(
      'with 7 years',
      `with ${years} years`,
    ),
  );
  expect(compact(lines.join('')), 'every word in the approved order').toBe(
    compact(expected.join('')),
  );
  const profiles =
    'hello@gaurastudio.com · linkedin.com/in/bohdan-razhyk-0617b08b · github.com/phase1912';
  expect(lines.find((line) => line.startsWith('hello@'))).toBe(
    HOST ? `${profiles} · ${HOST}` : profiles,
  );
  for (const job of cvFile('en').work) {
    expect(
      lines.some((line) => line.startsWith(job.name)),
      job.name,
    ).toBe(true);
  }
  const text = lines.join('\n');
  expect(text, 'no phone number').not.toMatch(PHONE);
  expect(text.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g)).toEqual(['hello@gaurastudio.com']);
  // The contacts are links (decision D3), the site's only when the build knows it.
  expect((await readPdfLinks(pdf)).map((link) => link.url)).toEqual([
    'mailto:hello@gaurastudio.com',
    'https://www.linkedin.com/in/bohdan-razhyk-0617b08b',
    'https://github.com/phase1912',
    ...(SITE_URL ? [new URL(SITE_URL).href] : []),
  ]);
});

test('MP-PDF-01 the layout of the original CV: sizes, margins, indents, spacing, 1 pt rules (criterion 3)', async () => {
  for (const locale of LOCALES) await expectOriginalLayout(builtPdf(locale), locale, locale);
});

test('MP-PDF-06 no heading ends a page; projects, achievements, schools and languages never split (criterion 4)', async () => {
  for (const locale of LOCALES) await expectWholeBlocks(builtPdf(locale), locale, locale);
});

test('MP-PDF-06 bookmarks: every section, the jobs under Work experience, their projects (decision D6)', async () => {
  for (const locale of LOCALES) {
    const words = cvFile(locale);
    const outline = await readPdfOutline(builtPdf(locale));
    const pdf = wordsOf(locale);
    expect(outline.map((item) => compact(item.title).toUpperCase())).toEqual(
      pdf.map((title) => compact(title).toUpperCase()),
    );
    const jobs = outline[3]?.items ?? [];
    expect(jobs.map((job) => job.title)).toEqual(
      words.work.map((job) => (job.url ? `${job.name} · ${new URL(job.url).host}` : job.name)),
    );
    for (const [index, job] of words.work.entries()) {
      expect(jobs[index]?.items.length, `${locale} ${job.name}: its projects`).toBe(
        job.x.projects.length,
      );
    }
  }
});

/** The five section heads of the PDF in a language, in order. */
function wordsOf(locale: 'en' | 'uk'): string[] {
  return locale === 'en'
    ? ['Summary', 'Hard skills', 'Languages', 'Work experience', 'Education']
    : ['Про мене', 'Технічні навички', 'Мови', 'Досвід роботи', 'Освіта'];
}

test('MP-PDF-08 the Ukrainian PDF: the same structure in Cyrillic, in the embedded fonts (criterion 5)', async () => {
  const lines = allLines(await readPdf(builtPdf('uk'))).map((line) => line.text);
  const text = compact(lines.join('')).toUpperCase();
  let from = 0;
  for (const head of wordsOf('uk')) {
    const at = text.indexOf(compact(head).toUpperCase(), from);
    expect(at, `${head}, after the heads before it`).toBeGreaterThan(from);
    from = at;
  }
  const words = cvFile('uk');
  for (const job of words.work) {
    expect(
      lines.some((line) => line.startsWith(job.name)),
      job.name,
    ).toBe(true);
    for (const project of job.x.projects) {
      expect(text, project.name).toContain(compact(project.name).toUpperCase());
    }
  }
  expect(lines.filter((line) => line === 'Проєкти:')).toHaveLength(words.work.length);
  expect(lines.join('\n').match(/[а-яіїєґ]/gi)?.length, 'Cyrillic text').toBeGreaterThan(3000);
  expect(lines.join('\n')).not.toMatch(PHONE);
});
