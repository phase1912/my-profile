import { readFileSync, statSync } from 'node:fs';
import { yearsSince } from '../src/lib/cv-format';

/** The part of one language's CV file the page tests compare the page against. */
export interface CvFile {
  basics: {
    name: string;
    summary: string;
    email: string;
    location: { country: string };
    profiles: { network: string; url: string }[];
    x: { careerStart: string };
  };
  work: {
    name: string;
    position: string;
    url?: string;
    startDate: string;
    endDate: string | null;
    x: {
      intro?: string;
      platform?: string;
      projects: {
        id: string;
        name: string;
        note?: string;
        period?: string;
        technologies: string[];
        highlights: string[];
      }[];
      achievements: string;
    };
  }[];
  skills: { id: string; name: string; keywords: string[] }[];
  education: {
    institution: string;
    area: string;
    studyType?: string;
    startDate: string;
    endDate: string | null;
    location: string;
    x?: { note: string };
  }[];
  languages: { language: string; fluency: string; x: { code: string } }[];
}

/** One language's CV as written on disk. */
export function cvFile(locale: 'en' | 'uk'): CvFile {
  return JSON.parse(readFileSync(`src/content/cv/${locale}.json`, 'utf8')) as CvFile;
}

/**
 * The years of experience the built page must show: the build's own calculation on the day
 * the CV page was built (the file's time), not on the day the tests run.
 */
export function yearsAtBuild(careerStart: string): number {
  return yearsSince(careerStart, statSync('dist/cv/index.html').mtime);
}

/** The colour of every token in each theme, as the browser reports it (`rgb(r, g, b)`). */
export function tokenColours(): Record<'dark' | 'light', Set<string>> {
  const css = readFileSync('src/styles/tokens.css', 'utf8');
  const valuesOf = (marker: string): Set<string> => {
    const end = css.indexOf('}', css.indexOf(marker));
    const body = css.slice(css.lastIndexOf('{', end), end);
    return new Set(
      [...body.matchAll(/#([0-9a-f]{6})/gi)].map(([, hex = '']) => {
        const [r, g, b] = [0, 2, 4].map((at) => parseInt(hex.slice(at, at + 2), 16));
        return `rgb(${r}, ${g}, ${b})`;
      }),
    );
  };
  return { dark: valuesOf("[data-theme='dark']"), light: valuesOf("[data-theme='light']") };
}
