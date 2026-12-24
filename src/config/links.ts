import type { Dictionary } from '../i18n/en';

/**
 * The site's public e-mail (MP-SHELL-13), shown in every footer. Cloudflare Email Routing
 * forwards it to the owner's mailbox; the address itself is the same in both languages.
 */
export const contactEmail = 'hello@gaurastudio.com';

/** The owner's public profiles (MP-SHELL-14); labels come from the dictionaries. */
export const profiles: readonly { id: keyof Dictionary['footer']['profiles']; href: string }[] = [
  { id: 'github', href: 'https://github.com/phase1912' },
  { id: 'linkedin', href: 'https://www.linkedin.com/in/bohdan-razhyk-0617b08b' },
];

/** Which of the dictionary's legal words labels a link. */
export type LegalKind = 'privacy' | 'terms' | 'support';

/** One app's public legal pages, shown in every footer (MP-SHELL-15). */
export interface AppLegal {
  /** Stable id, used in test ids. */
  id: string;
  /** The app's name and folder label in the dictionaries. */
  words: keyof Dictionary['footer']['apps'];
  links: readonly { kind: LegalKind; href: string }[];
}

/**
 * Each app's legal pages as they exist today (checked in the apps' code on 2026-12-23).
 * Budget Planner's support page is its Help page.
 */
export const appLegal: readonly AppLegal[] = [
  {
    id: 'budget-planner',
    words: 'budgetPlanner',
    links: [
      { kind: 'privacy', href: 'https://budget.gaurastudio.com/privacy' },
      { kind: 'terms', href: 'https://budget.gaurastudio.com/terms' },
      { kind: 'support', href: 'https://budget.gaurastudio.com/help' },
    ],
  },
  {
    id: 'life-planner',
    words: 'lifePlanner',
    links: [
      { kind: 'privacy', href: 'https://family.gaurastudio.com/privacy' },
      { kind: 'terms', href: 'https://family.gaurastudio.com/terms' },
      { kind: 'support', href: 'https://family.gaurastudio.com/support' },
    ],
  },
];
