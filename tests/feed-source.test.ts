import { describe, expect, it } from 'vitest';
import { isNotFound } from '../scripts/lib/feed-source';

// How `npm run feed:pull` reads git's answer when the data repository cannot be read
// (criterion 2 of docs/mvp/my-profile/plans/f6-data-feed.md): the messages below were recorded
// from git 2.x against github.com and local paths.

const URL = 'https://github.com/phase1912/my-profile-data.git';

/** Not there for an anonymous reader: missing, or private. The build then has no feed. */
const NO_FEED = [
  `fatal: could not read Username for 'https://github.com': terminal prompts disabled`,
  `remote: Repository not found.\nfatal: repository '${URL}/' not found`,
  'ERROR: Repository not found.\nfatal: Could not read from remote repository.\n\nPlease make sure you have the correct access rights\nand the repository exists.',
  `fatal: '/tmp/my-profile-data' does not appear to be a git repository\nfatal: Could not read from remote repository.`,
];

/** Anything else: the pull fails, so a build never quietly loses its data. */
const FAILURES = [
  `remote: Internal Server Error\nfatal: unable to access '${URL}/': The requested URL returned error: 500`,
  `fatal: unable to access '${URL}/': Could not resolve host: github.com`,
  `fatal: unable to access '${URL}/': Failed to connect to 127.0.0.1 port 1 after 0 ms: Couldn't connect to server`,
  `fatal: unable to access '${URL}/': Operation timed out after 300000 milliseconds with 0 bytes received`,
  `fatal: unable to access '${URL}/': The requested URL returned error: 403`,
  'git@github.com: Permission denied (publickey).\nfatal: Could not read from remote repository.',
  '',
];

describe('MP-HOME-12 · feed:pull tells a missing data repository from a failure', () => {
  for (const message of NO_FEED) {
    it(`no feed yet: ${message.split('\n')[0]}`, () => expect(isNotFound(message)).toBe(true));
  }
  for (const message of FAILURES) {
    it(`fails: ${message.split('\n')[0] || '(nothing printed)'}`, () => {
      expect(isNotFound(message)).toBe(false);
    });
  }
});
