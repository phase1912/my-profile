import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { NOTE_MAX, parseFeed, TITLE_MAX } from '../src/lib/feed';

// The feed's text rules (docs/features/feed.md, "Text rules"), the contract shared with the
// monorepo's producer: both run tests/fixtures/feed-text-vectors.json, so a text one side
// accepts is never refused by the other (MP-TASKS-06, criterion 3 of the f6 plan).

interface Vector {
  why: string;
  text: string;
}
interface Length {
  field: 'title' | 'note';
  unit: string;
  count: number;
  valid: boolean;
}
const vectors = JSON.parse(readFileSync('tests/fixtures/feed-text-vectors.json', 'utf8')) as {
  titleMax: number;
  noteMax: number;
  refused: Vector[];
  accepted: Vector[];
  lengths: Length[];
};

/** Every text field of a task, by the limit it follows. */
const FIELDS = { title: ['title', 'titleUk'], note: ['note', 'noteUk'] } as const;
const ALL = [...FIELDS.title, ...FIELDS.note];
const fixture = readFileSync('tests/fixtures/feed-valid.json', 'utf8');

/** The fixture with task 0's `field` set to `text`, parsed: '' when it passes, else the error. */
function failureOf(field: string, text: string): string {
  const feed = JSON.parse(fixture) as { tasks: Record<string, unknown>[] };
  const task = feed.tasks[0];
  if (!task) throw new Error('the fixture has no task');
  task[field] = text;
  try {
    parseFeed(feed, 'feed.json');
    return '';
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

describe('MP-TASKS-06 · the shared text rules', () => {
  it('the vectors use the schema’s limits', () => {
    expect([vectors.titleMax, vectors.noteMax]).toStrictEqual([TITLE_MAX, NOTE_MAX]);
  });

  for (const vector of vectors.refused) {
    it(`refuses ${vector.why}, in every text field`, () => {
      for (const field of ALL) {
        expect(failureOf(field, vector.text), field).toMatch(
          new RegExp(`^tasks\\.0\\.${field}: `, 'm'),
        );
      }
    });
  }

  for (const vector of vectors.accepted) {
    it(`accepts ${vector.why}, in every text field`, () => {
      for (const field of ALL) expect(failureOf(field, vector.text), field).toBe('');
    });
  }

  for (const { field, unit, count, valid } of vectors.lengths) {
    it(`${valid ? 'accepts' : 'refuses'} ${count} × "${unit}" in a ${field} (code points)`, () => {
      for (const name of FIELDS[field]) {
        const message = failureOf(name, unit.repeat(count));
        if (valid) expect(message, name).toBe('');
        else expect(message, name).toMatch(new RegExp(`^tasks\\.0\\.${name}: .*${count - 1}`, 'm'));
      }
    });
  }
});
