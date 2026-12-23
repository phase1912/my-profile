import bootSource from './head-boot.js?raw';
import tokensCss from '../styles/tokens.css?raw';
import { STORAGE_KEYS } from './storage';

/**
 * The inline head script, built from `head-boot.js` with the storage keys of STORAGE_KEYS
 * baked in. The JSDoc block is left out of the page; the code itself ships unchanged.
 */
export function headBootScript(): string {
  const body = bootSource.replace(/\/\*\*[\s\S]*?\*\/\s*/, '').replace(/^export\s+/m, '');
  return `(function(){${body}headBoot(${JSON.stringify(STORAGE_KEYS)},window);})();`;
}

/**
 * Styles inlined in <head> so the first paint already has the theme's ground, before the
 * stylesheet arrives (no white flash, MP-SHELL-10): the colour tokens and the page ground.
 */
export function criticalStyle(): string {
  return `${tokensCss.replace(/\/\*[\s\S]*?\*\//g, '').trim()}\nhtml{background-color:var(--mp-ground);color:var(--mp-text)}`;
}
