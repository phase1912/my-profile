import type { Dictionary } from './en';

/** "N років досвіду" with the plural form Ukrainian needs: 1 рік, 2–4 роки, 5–20 років. */
export function yearsOfExperienceUk(years: number): string {
  const [ones, tens] = [years % 10, years % 100];
  if (ones === 1 && tens !== 11) return `${years} рік досвіду`;
  if (ones >= 2 && ones <= 4 && (tens < 12 || tens > 14)) return `${years} роки досвіду`;
  return `${years} років досвіду`;
}

/**
 * Every word of the site in Ukrainian, typed as the English dictionary so a missing or
 * extra key fails `astro check` (MP-SHELL-16). Translated by the developer, read by the owner.
 */
export const uk: Dictionary = {
  meta: {
    title: 'Богдан Ражик — full-stack розробник',
    description:
      'Богдан Ражик, full-stack розробник (.NET і React): резюме, проєкти та над чим я працюю.',
  },
  person: {
    name: 'Богдан Ражик',
    role: 'Full-stack розробник — .NET і React',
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
    navLabel: 'Основне меню',
    languageLabel: 'Мова',
    themeToLight: 'Увімкнути світлу тему',
    themeToDark: 'Увімкнути темну тему',
  },
  menu: {
    label: 'Меню',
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
      'Сім років розробки бізнесових і корпоративних застосунків. Удень — фінансова торгова платформа та кредитна аналітика на основі LLM в AllVue. У вільний час проєктую, створюю й випускаю власні застосунки — від бази даних до публікації в магазинах.',
  },
  cv: {
    title: 'Резюме — Богдан Ражик',
    description:
      'Резюме Богдана Ражика, full-stack розробника (.NET і React): досвід, проєкти, навички та освіта.',
    prompt: 'cat cv.md',
    experience: yearsOfExperienceUk,
    contactsLabel: 'Контакти',
    contacts: {
      email: 'email',
      linkedin: 'linkedin',
      github: 'github',
    },
    sections: {
      summary: 'про мене',
      experience: 'досвід',
      skills: 'навички',
      education: 'освіта',
      languages: 'мови',
    },
    present: 'дотепер',
    current: 'зараз',
    platform: 'Платформа:',
    achievements: 'Досягнення:',
    note: 'Ця сторінка друкується як охайний PDF — англійською та українською. Номер телефону є лише в PDF, який я надсилаю особисто.',
    updated: (date: string): string => `оновлено ${date}`,
    download: 'cv.pdf',
    downloadHint: '(завантажити резюме у PDF, українською)',
    pdf: {
      sections: {
        summary: 'Про мене',
        skills: 'Технічні навички',
        languages: 'Мови',
        experience: 'Досвід роботи',
        education: 'Освіта',
      },
      frameworks: 'Фреймворки та бібліотеки',
      projects: 'Проєкти:',
      technologies: 'Технології:',
      present: 'дотепер',
      current: '(поточний)',
      degree: (studyType: string, area: string): string =>
        `${studyType} за спеціальністю «${area}»`,
    },
  },
  projects: {
    title: 'Проєкти — Богдан Ражик',
    description:
      'Власні застосунки Богдана Ражика: що вміє кожен і як він збудований — від бази даних до магазину застосунків.',
    prompt: 'ls projects/',
    heading: 'projects',
    intro:
      'Мої власні застосунки: спроєктовані, створені й випущені у вільний час — від бази даних до публікації в магазинах.',
    more: 'як це збудовано',
    moreLabel: (name: string): string => `як це збудовано: ${name}`,
    home: 'на головну',
  },
  project: {
    title: (name: string): string => `${name} — Богдан Ражик`,
    breadcrumbLabel: 'Навігаційний ланцюжок',
    breadcrumbRoot: '~/projects',
    back: 'усі проєкти',
    stores: { 'google-play': 'google play', 'app-store': 'app store' },
    soon: (store: string): string => `${store} — незабаром`,
    screenshotsLabel: 'Знімки екрана',
    factsPrompt: 'cat facts.yaml',
    diagramPrompt: 'cat flow.txt',
    sections: {
      features: 'Що вміє',
      built: 'Як це збудовано',
      milestones: 'Етапи',
    },
    stackLabel: 'Стек',
    treePrompt: (slug: string): string => `tree ${slug} -L 1`,
    partsPrompt: 'cat parts.txt',
    next: 'далі',
    legalPrompt: (slug: string): string => `legal --app ${slug}`,
    policiesLabel: 'Політики конфіденційності застосунків',
  },
  notFound: {
    title: 'Сторінку не знайдено — Богдан Ражик',
    code: '404',
    heading: 'Сторінку не знайдено',
    message: 'За цією адресою нічого немає. Можливо, сторінку перенесли або в посиланні є помилка.',
    home: 'На головну',
  },
  footer: {
    contact: 'contact',
    profilesLabel: 'Профілі',
    profiles: {
      github: 'github',
      linkedin: 'linkedin',
    },
    apps: {
      budgetPlanner: { name: 'Budget Planner', folder: 'budget-planner/' },
      lifePlanner: { name: 'Life Planner', folder: 'life-planner/' },
    },
    legalLabel: (app: string): string => `${app}: правові документи`,
    privacy: 'Конфіденційність',
    terms: 'Умови',
    support: 'Підтримка',
    newTab: '(відкривається в новій вкладці)',
    copyright: '© 2026 Богдан Ражик · gaurastudio.com',
  },
};
