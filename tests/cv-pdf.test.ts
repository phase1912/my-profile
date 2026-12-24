import { describe, expect, it } from 'vitest';
import { en } from '../src/i18n/en';
import { uk } from '../src/i18n/uk';
import { getCv, type Cv } from '../src/lib/cv';
import {
  pdfContacts,
  pdfEducationParts,
  pdfFileName,
  pdfLanguages,
  pdfPath,
  pdfPeriod,
  pdfSkillLines,
  printTemplatePath,
  siteHost,
} from '../src/lib/cv-pdf';
import { PDF_CV } from './fixtures/cv-pdf';

// How the PDF words the CV data (f5, MP-PDF-01..03, -07): the approved artboard text in
// tests/fixtures/cv-pdf.ts is the reference; the whole printed text is checked in
// e2e/cv-pdf.spec.ts.

const DAY = new Date('2026-12-23T12:00:00Z');
const cvEn = getCv('en', DAY);
const cvUk = getCv('uk', DAY);

describe('PDF files and templates (MP-PDF-04, -07)', () => {
  it('names the files and the internal templates per language', () => {
    expect(pdfFileName('en')).toBe('cv-bohdan-razhyk-en.pdf');
    expect(pdfPath('uk')).toBe('/cv/cv-bohdan-razhyk-uk.pdf');
    expect(printTemplatePath('en')).toBe('/_print/cv-en/');
  });
});

describe('PDF wording (MP-PDF-01, -03)', () => {
  it('dates jobs and schools as the original CV: 08.2026 - Present', () => {
    expect(pdfPeriod('2026-08', null, en.cv.pdf.present)).toBe('08.2026 - Present');
    expect(pdfPeriod('2022-08', '2025-02', en.cv.pdf.present)).toBe('08.2022 - 02.2025');
    expect(pdfPeriod('2009', '2014', uk.cv.pdf.present)).toBe('2009 - 2014');
    expect(pdfPeriod('2026-08', null, uk.cv.pdf.present)).toBe('08.2026 - дотепер');
  });

  it('prints the hard skills in the artboard order, back end and front end as one line', () => {
    const lines = pdfSkillLines(cvEn, en.cv.pdf.frameworks).map(
      (line) => [line.label, line.keywords.join(', ')] as const,
    );
    expect(lines).toEqual(PDF_CV.skills);
    expect(pdfSkillLines(cvUk, uk.cv.pdf.frameworks)[1]?.label).toBe('Фреймворки та бібліотеки');
  });

  it('keeps a skill group the order does not name, and refuses a missing one', () => {
    const extra: Cv = {
      ...cvEn,
      skills: [...cvEn.skills, { id: 'x', name: 'X', keywords: ['Y'] }],
    };
    expect(pdfSkillLines(extra, 'F').at(-1)).toEqual({ label: 'X', keywords: ['Y'] });
    const missing: Cv = { ...cvEn, skills: cvEn.skills.filter((group) => group.id !== 'ai') };
    expect(() => pdfSkillLines(missing, 'F')).toThrow('the CV has no skill group "ai"');
  });

  it('joins the languages as the original CV does', () => {
    expect(pdfLanguages(cvEn)).toBe(PDF_CV.languages);
    expect(pdfLanguages(cvUk)).toMatch(/^Англійська - вище середнього/);
  });

  it('words a school as degree in area, then each part of the note', () => {
    const [woolf, step] = cvEn.education;
    if (!woolf || !step) throw new Error('missing schools');
    expect(pdfEducationParts(woolf, en.cv.pdf.degree)).toEqual([
      'Master of Science in Computer Science',
      'thesis: Budget Planner',
      'degree pending',
    ]);
    expect(pdfEducationParts(step, en.cv.pdf.degree)).toEqual(['Software Engineering']);
    expect(pdfEducationParts(cvUk.education[2] ?? woolf, uk.cv.pdf.degree)).toEqual([
      'Спеціаліст за спеціальністю «Механічне проєктування»',
    ]);
  });
});

describe('PDF contacts (MP-PDF-02)', () => {
  it('lists the e-mail, LinkedIn and GitHub, never a phone, and no site without SITE_URL', () => {
    const line = pdfContacts(cvEn, undefined)
      .map((contact) => contact.text)
      .join(' · ');
    expect(line).toBe(PDF_CV.contacts.replace(' · gaurastudio.com', ''));
    expect(line).not.toMatch(/\+\s?\d/);
    expect(siteHost(undefined)).toBeUndefined();
  });

  it('adds the deployed address when SITE_URL is set, and links every item', () => {
    expect(siteHost('https://example.pages.dev')).toBe('example.pages.dev');
    const contacts = pdfContacts(cvEn, 'https://example.pages.dev');
    expect(contacts.map((contact) => contact.text).at(-1)).toBe('example.pages.dev');
    expect(contacts.map((contact) => contact.href)).toEqual([
      'mailto:hello@gaurastudio.com',
      'https://www.linkedin.com/in/bohdan-razhyk-0617b08b',
      'https://github.com/phase1912',
      'https://example.pages.dev/',
    ]);
  });
});
