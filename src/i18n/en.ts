/**
 * Every word of the site in English, the reference shape for every other language.
 * A key added here and missing in `uk.ts` fails `astro check` (MP-SHELL-16). Terminal-style
 * words (paths, commands, brand names) are here too, with the same text in both languages.
 */
export const en = {
  meta: {
    title: 'Bohdan Razhyk — Full-stack developer',
    description:
      "Bohdan Razhyk, full-stack developer (.NET & React): CV, projects and what I'm working on.",
  },
  person: {
    name: 'Bohdan Razhyk',
    role: 'Full-stack developer — .NET & React',
  },
  brand: {
    prompt: '~/',
    handle: 'bohdan-razhyk',
  },
  languages: {
    en: 'en',
    uk: 'укр',
  },
  header: {
    navLabel: 'Main',
    languageLabel: 'Language',
    themeToLight: 'Switch to light theme',
    themeToDark: 'Switch to dark theme',
  },
  menu: {
    label: 'Menu',
    prompt: 'ls ~/',
  },
  nav: {
    projects: 'projects/',
    now: 'now/',
    writing: 'writing/',
    cv: 'cv/',
  },
  hero: {
    prompt: 'whoami',
    intro:
      'Seven years of business and enterprise applications. By day, a financial trading platform and LLM-based credit research at AllVue. In my own time I design, build and ship my own apps, from the database to the store.',
  },
  cv: {
    title: 'CV — Bohdan Razhyk',
    description:
      'CV of Bohdan Razhyk, full-stack developer (.NET & React): experience, projects, skills and education.',
    prompt: 'cat cv.md',
    experience: (years: number): string =>
      `${years} ${years === 1 ? 'year' : 'years'} of experience`,
    contactsLabel: 'Contacts',
    contacts: {
      email: 'email',
      linkedin: 'linkedin',
      github: 'github',
    },
    sections: {
      summary: 'summary',
      experience: 'experience',
      skills: 'skills',
      education: 'education',
      languages: 'languages',
    },
    /** The open end of a date range: `08.2026 → now`. */
    present: 'now',
    /** A project that is still running. */
    current: 'now',
    platform: 'Platform:',
    achievements: 'Achievements:',
    note: 'This page prints as a clean PDF, in English and Ukrainian. A phone number is only in the PDF I send myself.',
    updated: (date: string): string => `updated ${date}`,
    /** The `↓ cv.pdf` button (MP-CV-02): a file name, the same in both languages. */
    download: 'cv.pdf',
    downloadHint: '(download the CV as a PDF, in English)',
    /** The A4 PDF (f5): the original CV's headings and labels. */
    pdf: {
      sections: {
        summary: 'Summary',
        skills: 'Hard skills',
        languages: 'Languages',
        experience: 'Work experience',
        education: 'Education',
      },
      frameworks: 'Frameworks and Libraries',
      projects: 'Projects:',
      technologies: 'Technologies:',
      present: 'Present',
      current: '(current)',
      degree: (studyType: string, area: string): string => `${studyType} in ${area}`,
    },
  },
  notFound: {
    title: 'Page not found — Bohdan Razhyk',
    code: '404',
    heading: 'Page not found',
    message: 'There is nothing at this address. The page may have moved, or the link has a typo.',
    home: 'Go to the home page',
  },
  footer: {
    contact: 'contact',
    profilesLabel: 'Profiles',
    profiles: {
      github: 'github',
      linkedin: 'linkedin',
    },
    apps: {
      budgetPlanner: { name: 'Budget Planner', folder: 'budget-planner/' },
      lifePlanner: { name: 'Life Planner', folder: 'life-planner/' },
    },
    legalLabel: (app: string): string => `${app}: legal pages`,
    privacy: 'Privacy',
    terms: 'Terms',
    support: 'Support',
    newTab: '(opens in a new tab)',
    copyright: '© 2026 Bohdan Razhyk · gaurastudio.com',
  },
};

/** The shape every language must match. */
export type Dictionary = typeof en;
