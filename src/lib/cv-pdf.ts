/**
 * How the A4 PDF of the CV (f5, MP-PDF-01..08) words the CV data, kept apart from the page's
 * wording because the PDF follows the owner's original CV: dates as `08.2026 - Present`,
 * the back-end and front-end groups joined into one "Frameworks and Libraries" line, the
 * contacts as one centred line. Plain functions, shared by the print template and the tests.
 */
// With extensions: `npm run pdf:private` runs the print step straight under Node.
import type { Cv } from './cv-schema.ts';
import { formatMonth, shortUrl } from './cv-format.ts';

/** The PDFs' folder in the built site: `dist/cv/`, next to the CV page. */
export const PDF_DIR = 'cv';

/** The two PDFs' languages; each has its own print template and file (MP-PDF-07, -08). */
export const PDF_LOCALES = ['en', 'uk'] as const;
export type PdfLocale = (typeof PDF_LOCALES)[number];

/** `cv-bohdan-razhyk-en.pdf`: the file name a recruiter's download keeps (MP-PDF-07). */
export function pdfFileName(locale: PdfLocale): string {
  return `cv-bohdan-razhyk-${locale}.pdf`;
}

/** The site path of one language's PDF: `/cv/cv-bohdan-razhyk-en.pdf`. */
export function pdfPath(locale: PdfLocale): string {
  return `/${PDF_DIR}/${pdfFileName(locale)}`;
}

/** The internal page the build prints one language's PDF from, then deletes (MP-PDF-04). */
export function printTemplatePath(locale: PdfLocale): string {
  return `/_print/cv-${locale}/`;
}

/** `2026-08`, `null` → `08.2026 - Present`, as the original CV dates jobs and schools. */
export function pdfPeriod(start: string, end: string | null, present: string): string {
  return `${formatMonth(start)} - ${end === null ? present : formatMonth(end)}`;
}

/**
 * The address the contacts line shows: the host of the build's `SITE_URL`, or none — the bare
 * domain still redirects elsewhere until the owner switches it (decision of 2026-12-24).
 */
export function siteHost(siteUrl: string | undefined): string | undefined {
  return siteUrl ? new URL(siteUrl).host : undefined;
}

/** One item of the centred contacts line: what it reads and where it links. */
export interface PdfContact {
  id: 'email' | 'linkedin' | 'github' | 'site';
  text: string;
  href: string;
}

/**
 * The contacts line (MP-PDF-02): the public e-mail, LinkedIn, GitHub and — only when the build
 * knows its public address — the site; every item a link, never a phone (the private copy adds
 * the phone when it prints, outside any built file, MP-PDF-05). Throws when the CV lacks one
 * of the two profiles.
 */
export function pdfContacts(cv: Cv, siteUrl: string | undefined): PdfContact[] {
  const profile = (network: string): string => {
    const found = cv.basics.profiles.find((item) => item.network.toLowerCase() === network);
    if (!found) throw new Error(`the CV has no ${network} profile`);
    return found.url;
  };
  const contacts: PdfContact[] = [
    { id: 'email', text: cv.basics.email, href: `mailto:${cv.basics.email}` },
    { id: 'linkedin', text: shortUrl(profile('linkedin')), href: profile('linkedin') },
    { id: 'github', text: shortUrl(profile('github')), href: profile('github') },
  ];
  const host = siteHost(siteUrl);
  // The address as a PDF link carries it (`https://host/`), so the build and its readers agree.
  if (siteUrl && host) contacts.push({ id: 'site', text: host, href: new URL(siteUrl).href });
  return contacts;
}

/** One "Hard skills" line: the bold label and the keywords after it. */
export interface PdfSkillLine {
  label: string;
  keywords: string[];
}

/**
 * The "Hard skills" lines in the order the `PDF-1` artboard prints them: programming
 * languages, frameworks (the data's `back-end` then `front-end`, under one label), AI, cloud,
 * tools, markup, databases. A group the data adds later follows at the end, so nothing is
 * dropped. Throws when a group the order names is missing.
 */
export function pdfSkillLines(cv: Cv, frameworksLabel: string): PdfSkillLine[] {
  const byId = new Map(cv.skills.map((group) => [group.id, group]));
  const take = (id: string): Cv['skills'][number] => {
    const group = byId.get(id);
    if (!group) throw new Error(`the CV has no skill group "${id}"`);
    byId.delete(id);
    return group;
  };
  const line = (id: string): PdfSkillLine => {
    const group = take(id);
    return { label: group.name, keywords: group.keywords };
  };
  const frameworks = {
    label: frameworksLabel,
    keywords: [...take('back-end').keywords, ...take('front-end').keywords],
  };
  const ordered = [line('languages'), frameworks, line('ai'), line('cloud-devops')];
  ordered.push(line('tools'), line('markup'), line('databases'));
  return [...ordered, ...[...byId.keys()].map(line)];
}

/** The languages line: `English - Upper-Intermediate, Ukrainian - Native, …`. */
export function pdfLanguages(cv: Cv): string {
  return cv.languages.map((item) => `${item.language} - ${item.fluency}`).join(', ');
}

/**
 * A school's second line as parts: the degree with its area (worded per language by
 * `degree`), or the area alone, then each part of the note — `Master of Science in Computer
 * Science`, `thesis: Budget Planner`, `degree pending` — printed joined by " · ".
 */
export function pdfEducationParts(
  school: Cv['education'][number],
  degree: (studyType: string, area: string) => string,
): string[] {
  const title = school.studyType ? degree(school.studyType, school.area) : school.area;
  return [title, ...(school.x?.note.split(' · ') ?? [])];
}
