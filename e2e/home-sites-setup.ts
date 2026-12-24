import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildHomeSites, HOME_SITES_DIR } from './home-sites';

/**
 * Playwright's global setup: builds the home page's extra sites (e2e/home-sites.ts) into a fresh
 * temporary folder of this run and hands its path to the workers through `HOME_SITES_DIR`. A
 * failed build removes the folder and stops the run.
 */
export default function globalSetup(): void {
  const root = mkdtempSync(join(tmpdir(), 'my-profile-e2e-'));
  process.env[HOME_SITES_DIR] = root;
  try {
    buildHomeSites(root);
  } catch (error) {
    rmSync(root, { recursive: true, force: true });
    throw error;
  }
}
