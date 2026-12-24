import type { CalendarDay } from '../lib/heatmap';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const MONTHS_SHORT = MONTHS.map((month) => month.slice(0, 3));
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const number = (value: number): string => new Intl.NumberFormat('en-GB').format(value);
const YEARS_IN_WORDS = [
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
];
/** `Seven years`: in words from five to fifteen, in digits outside that range. */
const yearsAtStart = (years: number): string =>
  `${YEARS_IN_WORDS[years - 5] ?? number(years)} ${years === 1 ? 'year' : 'years'}`;
const commits = (count: number): string => `${number(count)} ${count === 1 ? 'commit' : 'commits'}`;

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
    /** The hero's paragraph; the years are counted from the CV, as in the code card. */
    intro: (years: number): string =>
      `${yearsAtStart(years)} of business and enterprise applications. By day, a financial trading platform and LLM-based credit research at AllVue. In my own time I design, build and ship my own apps, from the database to the store.`,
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
  /** The home page (MP-HOME-01..18); commands and paths are the same in both languages. */
  home: {
    /** The hero's second button: it moves to the projects below. */
    toProjects: 'cd projects/',
    /** The projects section's link to the index. */
    allProjects: 'ls projects/',
    /** The code card's file name. */
    codeFile: 'me.ts',
    sections: {
      projects: 'Projects',
      activity: 'Activity & now',
      writing: 'Writing',
    },
    /** The writing section's link to the index (MP-HOME-15), drawn only when there are posts. */
    allPosts: 'all posts →',
    activity: {
      prompt: (since: string): string => `git log --since ${since}`,
      /** The heatmap's row and column names: Mon, Wed and Fri are shown, as drawn. */
      weekdays: WEEKDAYS,
      months: MONTHS_SHORT,
      /** A cell's tooltip: `Mon 17 Aug: 12 commits`. */
      day: (day: CalendarDay, count: number): string =>
        `${WEEKDAYS[day.weekday] ?? ''} ${day.day} ${MONTHS_SHORT[day.month] ?? ''}: ${commits(count)}`,
      /** The whole heatmap as a screen reader hears it. */
      summary: (count: number, days: number, since: CalendarDay): string =>
        `${commits(count)} on ${number(days)} ${days === 1 ? 'day' : 'days'} since ${since.day} ${MONTHS[since.month] ?? ''} ${since.year}`,
      less: 'less',
      more: 'more',
      number,
      counts: {
        commits: 'commits',
        pullRequests: 'pull requests',
        activeDays: 'active days',
      },
      caption:
        'Both apps and the accounts service live in one private repository: the code stays private, the counts are public.',
    },
    tasks: {
      prompt: 'issues --open',
      label: 'Public tasks',
      /** The link to the tasks board (MP-HOME-14), drawn only when the board is built. */
      all: 'all tasks →',
      /** A task's status line; a closed task is `✓ done`, a closed bug `✓ fixed`. */
      status: {
        'in-progress': 'in progress',
        next: 'next',
        done: 'done',
        fixed: 'fixed',
      },
      /** The app a task belongs to, as the tasks page's filters name it. */
      apps: {
        'budget-planner': 'budget planner',
        'life-planner': 'life planner',
        accounts: 'accounts',
      },
    },
  },
  /** The projects index (MP-PROJECTS-01); `prompt` and `heading` are paths, the same in both. */
  projects: {
    title: 'Projects — Bohdan Razhyk',
    description:
      "Bohdan Razhyk's own apps: what each one does and how it is built, from the database to the store.",
    prompt: 'ls projects/',
    heading: 'projects',
    intro:
      'My own apps, designed, built and shipped in my own time — from the database to the store.',
    /** A card's link to its project page, before the arrow. */
    more: "how it's built",
    /** The same link as a screen reader names it, so three cards' links differ. */
    moreLabel: (name: string): string => `how it's built: ${name}`,
    /** The index's own line above the footer: `← home`. */
    home: 'home',
  },
  /** A project page (MP-PROJECT-01..10); the project's own words are in its content file. */
  project: {
    title: (name: string): string => `${name} — Bohdan Razhyk`,
    breadcrumbLabel: 'Breadcrumb',
    breadcrumbRoot: '~/projects',
    /** The page's own line above the footer: `← all projects`. */
    back: 'all projects',
    stores: { 'google-play': 'google play', 'app-store': 'app store' },
    /** A store without a listing yet: `app store — soon`. */
    soon: (store: string): string => `${store} — soon`,
    screenshotsLabel: 'Screenshots',
    factsPrompt: 'cat facts.yaml',
    diagramPrompt: 'cat flow.txt',
    sections: {
      features: 'What it does',
      built: "How it's built",
      milestones: 'Milestones',
    },
    stackLabel: 'Stack',
    treePrompt: (slug: string): string => `tree ${slug} -L 1`,
    /** A project whose folders are not shown lists its parts instead of a `tree`. */
    partsPrompt: 'cat parts.txt',
    /** The milestone still ahead. */
    next: 'next',
    legalPrompt: (slug: string): string => `legal --app ${slug}`,
    /** The legal row's list for a service with no pages of its own (Accounts). */
    policiesLabel: "The apps' privacy policies",
  },
  /**
   * The legal page (MP-LEGAL-01..06): the apps' names, status, lines and addresses are in their
   * project files; `prompt` is a command, the same in both languages.
   */
  legal: {
    title: 'Legal & support — Bohdan Razhyk',
    description:
      'Privacy policies, terms, help and deleting your data for every app by Bohdan Razhyk, and how to write to him.',
    prompt: 'ls legal/',
    heading: 'Legal & support',
    intro:
      "Privacy policies, terms and support for every app I publish, in one place. I'm an independent developer: you deal with me directly.",
    /** An app card's rows, by their link id, as B-legal names them. */
    rows: {
      privacy: 'Privacy policy',
      terms: 'Terms of use',
      support: 'Help and support',
      delete: 'Delete my account and data',
    },
    contactText: 'Questions about privacy, a payment or your data — write to me directly.',
    /**
     * The facts a store or a regulator asks for, label over value: the name, the country and
     * the languages come from the CV (`developerFacts`); these add only what the CV lacks.
     */
    facts: {
      developer: {
        label: 'developer',
        value: (name: string): string => `${name}, independent developer`,
      },
      country: {
        label: 'country',
        value: (country: string): string => `${country}, European Union`,
      },
      languages: {
        label: 'languages',
        value: (names: readonly string[]): string => names.join(', '),
      },
    },
  },
  /**
   * The tasks board (MP-TASKS-01..11): `prompt` is a command and the filter buttons' app names
   * are the same as the home's task rows, both the same in every language.
   */
  now: {
    title: 'Tasks & bugs — Bohdan Razhyk',
    description:
      "The public tasks and bugs of Bohdan Razhyk's apps: what is next, what is in progress and what is done.",
    prompt: 'issues --public',
    heading: 'Tasks & bugs',
    intro:
      'What I am working on across my apps, straight from my task tracker. Found a bug? Tell me — it will show up here once I pick it up.',
    boardLabel: 'Tasks by status',
    filters: {
      app: 'App',
      kind: 'Kind',
      apps: {
        all: 'all apps',
        'budget-planner': 'budget planner',
        'life-planner': 'life planner',
        accounts: 'accounts',
      },
      kinds: { all: 'everything', feature: 'features', bug: 'bugs' },
    },
    columns: { next: 'next', 'in-progress': 'in progress', done: 'done' },
    /** A card's kind pill. */
    kinds: { feature: 'feature', bug: 'bug' },
    /** An empty column: with no filter, and under a filter. */
    /** The screen-reader summary after a filter changes: `{shown}`, `{total}`, `{filter}` are filled in by the script. */
    statusPlain: 'Showing {shown} of {total} tasks',
    statusFiltered: 'Showing {shown} of {total} tasks: {filter}',
    emptyPlain: 'nothing here yet',
    emptyFiltered: 'nothing here for this filter',
    caption:
      'Tasks come from my tracker: only the ones I mark as public appear here, and the page rebuilds with the site.',
    updated: (date: string): string => `updated ${date}`,
  },
  /**
   * Writing (MP-WRITING-01, MP-POST-01..10): the index and the post pages. `prompt`, `heading`
   * and `breadcrumbRoot` are paths and commands, the same in both languages; a post's own
   * words are in its file.
   */
  writing: {
    title: 'Writing — Bohdan Razhyk',
    description:
      'Notes by Bohdan Razhyk on building his apps: architecture, the stack and what he learned shipping them.',
    prompt: 'ls writing/',
    heading: 'writing',
    intro: 'Notes on building my apps: architecture, the stack and what I learned shipping them.',
    listLabel: 'Posts',
    /** The read time as the list and the post's meta line say it. */
    readTime: (minutes: number): string => `${minutes} min read`,
    /** The note on a post that exists in one language only (MP-POST-10). */
    only: { en: 'only in English', uk: 'only in Ukrainian' },
    /** Where a post's day would be in `npm run dev`, for a draft (MP-POST-02). */
    draft: 'draft',
    rss: 'rss',
    rssLabel: 'RSS feed of the posts',
    /** The index's own line above the footer: `← home`. */
    home: 'home',
    /** The feed's own title, and the post pages' words. */
    feedTitle: 'Writing — Bohdan Razhyk',
    post: {
      title: (title: string): string => `${title} — Bohdan Razhyk`,
      breadcrumbLabel: 'Breadcrumb',
      breadcrumbRoot: '~/writing',
      authorRole: 'full-stack developer',
      contentsLabel: 'On this page',
      contents: 'on this page',
      share: 'share',
      linkedin: 'linkedin',
      linkedinLabel: 'Share on LinkedIn (opens in a new tab)',
      copy: 'copy link',
      copied: 'copied',
      copyFailed: "couldn't copy",
      back: 'all posts',
      next: 'next post',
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
    legalLabel: (app: string): string => `${app}: legal pages`,
    privacy: 'Privacy',
    terms: 'Terms',
    support: 'Support',
    newTab: '(opens in a new tab)',
    /** The link to the legal page (MP-LEGAL-08), at the right of the copyright row. */
    legal: 'legal & support',
    copyright: '© 2026 Bohdan Razhyk · gaurastudio.com',
  },
};

/** The shape every language must match. */
export type Dictionary = typeof en;
