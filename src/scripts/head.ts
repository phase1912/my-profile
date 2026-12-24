import bootSource from './head-boot.js?raw';
import motionSource from './motion-boot.js?raw';
import tokensCss from '../styles/tokens.css?raw';
import { STORAGE_KEYS } from './storage';

/** A browser module's source as inline code: its JSDoc block and `export` left out. */
const inlineBody = (source: string): string =>
  source.replace(/\/\*\*[\s\S]*?\*\/\s*/, '').replace(/^export\s+/m, '');

/**
 * The inline head script, built from `head-boot.js` with the storage keys of STORAGE_KEYS
 * baked in. The JSDoc block is left out of the page; the code itself ships unchanged.
 */
export function headBootScript(): string {
  return `(function(){${inlineBody(bootSource)}headBoot(${JSON.stringify(STORAGE_KEYS)},window);})();`;
}

/**
 * The home hero's inline script (`motion-boot.js`): marks the page for the typing animation
 * before the hero is parsed, unless reduced motion is asked for (MP-HOME-17). Its hash reaches
 * the CSP like the head script's (scripts/lib/security-headers.ts).
 */
export function motionBootScript(): string {
  return `(function(){${inlineBody(motionSource)}motionBoot(window);})();`;
}

/**
 * Styles inlined in <head> so the first paint already has the theme's ground, before the
 * stylesheet arrives (no white flash, MP-SHELL-10): the colour tokens and the page ground.
 */
export function criticalStyle(): string {
  return `${tokensCss.replace(/\/\*[\s\S]*?\*\//g, '').trim()}\nhtml{background-color:var(--mp-ground);color:var(--mp-text)}`;
}
