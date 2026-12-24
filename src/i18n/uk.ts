import type { CalendarDay } from '../lib/heatmap';
import type { Dictionary } from './en';

/**
 * The form of a Ukrainian noun after `count`: `one` for 1, 21, 31… (not 11), `few` for 2–4,
 * 22–24… (not 12–14), `many` for the rest (0, 5–20, 25…).
 */
export function pluralUk(count: number, one: string, few: string, many: string): string {
  const [ones, tens] = [count % 10, count % 100];
  if (ones === 1 && tens !== 11) return one;
  if (ones >= 2 && ones <= 4 && (tens < 12 || tens > 14)) return few;
  return many;
}

/** "N років досвіду" with the plural form Ukrainian needs: 1 рік, 2–4 роки, 5–20 років. */
export function yearsOfExperienceUk(years: number): string {
  return `${years} ${pluralUk(years, 'рік', 'роки', 'років')} досвіду`;
}

/** Months as a date names them: «17 серпня». */
const MONTHS_OF = [
  'січня',
  'лютого',
  'березня',
  'квітня',
  'травня',
  'червня',
  'липня',
  'серпня',
  'вересня',
  'жовтня',
  'листопада',
  'грудня',
];
const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];
const number = (value: number): string => new Intl.NumberFormat('uk-UA').format(value);
const YEARS_IN_WORDS = [
  'П’ять',
  'Шість',
  'Сім',
  'Вісім',
  'Дев’ять',
  'Десять',
  'Одинадцять',
  'Дванадцять',
  'Тринадцять',
  'Чотирнадцять',
  'П’ятнадцять',
];
/** «Сім років»: in words from five to fifteen, in digits outside that range. */
const yearsAtStart = (years: number): string =>
  `${YEARS_IN_WORDS[years - 5] ?? number(years)} ${pluralUk(years, 'рік', 'роки', 'років')}`;
const commits = (count: number): string =>
  `${number(count)} ${pluralUk(count, 'коміт', 'коміти', 'комітів')}`;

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
    intro: (years: number): string =>
      `${yearsAtStart(years)} розробки бізнесових і корпоративних застосунків. Удень — фінансова торгова платформа та кредитна аналітика на основі LLM в AllVue. У вільний час проєктую, створюю й випускаю власні застосунки — від бази даних до публікації в магазинах.`,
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
  home: {
    toProjects: 'cd projects/',
    allProjects: 'ls projects/',
    codeFile: 'me.ts',
    sections: {
      projects: 'Проєкти',
      activity: 'Активність і плани',
      writing: 'Дописи',
    },
    allPosts: 'усі дописи →',
    activity: {
      prompt: (since: string): string => `git log --since ${since}`,
      weekdays: WEEKDAYS,
      months: ['Січ', 'Лют', 'Бер', 'Кві', 'Тра', 'Чер', 'Лип', 'Сер', 'Вер', 'Жов', 'Лис', 'Гру'],
      day: (day: CalendarDay, count: number): string =>
        `${WEEKDAYS[day.weekday] ?? ''} ${day.day} ${MONTHS_OF[day.month] ?? ''}: ${commits(count)}`,
      summary: (count: number, days: number, since: CalendarDay): string =>
        `${commits(count)} за ${number(days)} ${pluralUk(days, 'активний день', 'активні дні', 'активних днів')} з ${since.day} ${MONTHS_OF[since.month] ?? ''} ${since.year} року`,
      less: 'менше',
      more: 'більше',
      number,
      counts: {
        commits: 'коміти',
        pullRequests: 'пул-реквести',
        activeDays: 'активні дні',
      },
      caption:
        'Обидва застосунки й сервіс облікових записів живуть в одному приватному репозиторії: код закритий, а цифри — публічні.',
    },
    tasks: {
      prompt: 'issues --open',
      label: 'Публічні задачі',
      all: 'усі задачі →',
      status: {
        'in-progress': 'у роботі',
        next: 'далі',
        done: 'готово',
        fixed: 'виправлено',
      },
      apps: {
        'budget-planner': 'budget planner',
        'life-planner': 'life planner',
        accounts: 'accounts',
      },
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
  legal: {
    title: 'Правова інформація і підтримка — Богдан Ражик',
    description:
      'Політики конфіденційності, умови, допомога й видалення даних для кожного застосунку Богдана Ражика та як йому написати.',
    prompt: 'ls legal/',
    heading: 'Правова інформація і підтримка',
    intro:
      'Політики конфіденційності, умови й підтримка всіх моїх застосунків в одному місці. Я незалежний розробник: ви маєте справу безпосередньо зі мною.',
    rows: {
      privacy: 'Політика конфіденційності',
      terms: 'Умови використання',
      support: 'Допомога й підтримка',
      delete: 'Видалити мій обліковий запис і дані',
    },
    contactText: 'Питання про конфіденційність, оплату чи ваші дані — пишіть мені напряму.',
    facts: {
      developer: {
        label: 'розробник',
        value: (name: string): string => `${name}, незалежний розробник`,
      },
      country: {
        label: 'країна',
        value: (country: string): string => `${country}, Європейський Союз`,
      },
      /** Inside a list only the first name keeps its capital: «Англійська, українська…». */
      languages: {
        label: 'мови',
        value: (names: readonly string[]): string =>
          names.map((name, i) => (i === 0 ? name : name.toLocaleLowerCase('uk'))).join(', '),
      },
    },
  },
  now: {
    title: 'Задачі й помилки — Богдан Ражик',
    description:
      'Публічні задачі й помилки в застосунках Богдана Ражика: що далі, що в роботі та що вже зроблено.',
    prompt: 'issues --public',
    heading: 'Задачі й помилки',
    intro:
      'Над чим я працюю в своїх застосунках — просто з мого трекера задач. Знайшли помилку? Повідомте мені — вона з’явиться тут, щойно я за неї візьмуся.',
    boardLabel: 'Задачі за станом',
    filters: {
      app: 'Застосунок',
      kind: 'Тип',
      apps: {
        all: 'усі застосунки',
        'budget-planner': 'budget planner',
        'life-planner': 'life planner',
        accounts: 'accounts',
      },
      kinds: { all: 'усе', feature: 'функції', bug: 'помилки' },
    },
    columns: { next: 'далі', 'in-progress': 'у роботі', done: 'готово' },
    kinds: { feature: 'функція', bug: 'помилка' },
    statusPlain: 'Показано {shown} із {total} задач',
    statusFiltered: 'Показано {shown} із {total} задач: {filter}',
    emptyPlain: 'тут поки нічого',
    emptyFiltered: 'тут нічого за цим фільтром',
    caption:
      'Задачі беруться з мого трекера: тут з’являються лише ті, які я позначив як публічні, а сторінка перебудовується разом із сайтом.',
    updated: (date: string): string => `оновлено ${date}`,
  },
  writing: {
    title: 'Дописи — Богдан Ражик',
    description:
      'Нотатки Богдана Ражика про створення своїх застосунків: архітектура, стек і що він дізнався, випускаючи їх.',
    prompt: 'ls writing/',
    heading: 'writing',
    intro:
      'Нотатки про створення моїх застосунків: архітектура, стек і що я дізнався, випускаючи їх.',
    listLabel: 'Дописи',
    readTime: (minutes: number): string => `${minutes} хв читання`,
    only: { en: 'лише англійською', uk: 'лише українською' },
    draft: 'чернетка',
    rss: 'rss',
    rssLabel: 'RSS-стрічка дописів',
    home: 'на головну',
    feedTitle: 'Дописи — Богдан Ражик',
    post: {
      title: (title: string): string => `${title} — Богдан Ражик`,
      breadcrumbLabel: 'Навігаційний ланцюжок',
      breadcrumbRoot: '~/writing',
      authorRole: 'full-stack розробник',
      contentsLabel: 'На цій сторінці',
      contents: 'на цій сторінці',
      share: 'поділитися',
      linkedin: 'linkedin',
      linkedinLabel: 'Поділитися в LinkedIn (відкриється в новій вкладці)',
      copy: 'копіювати посилання',
      copied: 'скопійовано',
      copyFailed: 'не вдалося скопіювати',
      back: 'усі дописи',
      next: 'наступний допис',
    },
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
    legalLabel: (app: string): string => `${app}: правові документи`,
    privacy: 'Конфіденційність',
    terms: 'Умови',
    support: 'Підтримка',
    newTab: '(відкривається в новій вкладці)',
    legal: 'правова інформація і підтримка',
    copyright: '© 2026 Богдан Ражик · gaurastudio.com',
  },
};
