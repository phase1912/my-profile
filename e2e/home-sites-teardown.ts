import { rmSync } from 'node:fs';
import { HOME_SITES_DIR } from './home-sites';

/** Playwright's global teardown: deletes this run's home builds (e2e/home-sites-setup.ts). */
export default function globalTeardown(): void {
  const root = process.env[HOME_SITES_DIR];
  if (root) rmSync(root, { recursive: true, force: true });
}
