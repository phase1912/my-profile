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
