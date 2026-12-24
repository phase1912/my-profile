import { describe, expect, it } from 'vitest';
import { getCv, type CvJob } from '../src/lib/cv';
import { locales } from '../src/i18n';
import { PLAN_DAY, rawCv, strings } from './cv-helpers';

// Criteria 4, 5 and 7 of docs/mvp/my-profile/plans/f3-cv-data.md: what the public CV may say.

const jobNamed = (locale: (typeof locales)[number], name: string): CvJob => {
  const job = getCv(locale, PLAN_DAY).work.find((j) => j.name === name);
  if (!job) throw new Error(`${locale}: no job named ${name}`);
  return job;
};

/**
 * Every word with a capital letter, Latin or Cyrillic, sentence starts and project names
 * included: the names an entry could carry. A new one fails the AllVue test until it is
 * added on purpose below.
 */
function namesIn(value: unknown): Set<string> {
  const found = new Set<string>();
  for (const text of strings(value)) {
    for (const word of text.split(/[\s,()→/«»]+/)) {
      if (/\p{Lu}/u.test(word)) found.add(word.replace(/[.,;:]+$/, ''));
    }
  }
  return found;
}

/** Names of products, technologies and public tools, the same in both languages. */
const SHARED_NAMES = [
  ...['.NET', 'ASP.NET', 'AWS', 'Azure', 'C#', 'CloudFormation', 'DevOps', 'Framework'],
  ...['JavaScript', 'TypeScript', 'Kendo', 'UI', 'LangChain', 'LangGraph', 'Python', 'React'],
  ...['S3', 'SFTP', 'SQS', 'Terraform', 'MCP', 'Model', 'Context', 'Protocol', 'Everest'],
  ...['AllVue', 'Claude', 'Copilot', 'Cursor', 'Integration', 'Service', 'Price', 'Waterfall'],
  ...['Full', 'Stack'],
];

/**
 * What the AllVue entry may carry in each language: the shared names, the generic words that
 * start its points, and the approved project names (MP-CV-06). Everest may be named; internal
 * project and team names never.
 */
const ALLVUE_NAMES = {
  en: new Set([
    ...SHARED_NAMES,
    ...['AI', 'LLMs', 'MCP-capable', 'Developer', 'Document-intelligence', 'Financial'],
    ...['Trading', 'Platform', 'An', 'The', 'Every', 'Extended', 'Tools', 'Deployed', 'Turns'],
    ...['Maps', 'Trade', 'Contributed', 'Integrations', 'Configured'],
  ]),
  uk: new Set([
    ...SHARED_NAMES,
    ...['LLM', 'MCP-сервер', 'ШІ-агент', 'ШІ-агентів', 'ШІ-вилучення', 'Процес', 'Фінансова'],
    ...['Сервіс', 'Перетворює', 'Зіставляє', 'Інструменти', 'Користувач', 'Кожне'],
    ...['Розширено', 'Розгортання', 'Потоки', 'Брав', 'Інтеграції', 'Конвеєр', 'Налаштував'],
  ]),
} as const;

describe('criterion 4 · MP-CV-06 · the AllVue entry', () => {
  it('English: its projects are the four approved ones', () => {
    expect(jobNamed('en', 'AllVue').x.projects.map((p) => p.name)).toEqual([
      'Document-intelligence workflow',
      'MCP server for Everest',
      'AI extraction of credit documents',
      'Financial Trading Platform',
    ]);
  });

  for (const locale of locales) {
    it(`${locale}: names nothing beyond the approved names`, () => {
      const job = jobNamed(locale, 'AllVue');
      const unknown = [...namesIn(job)].filter((name) => !ALLVUE_NAMES[locale].has(name));
      expect(unknown).toEqual([]);
      expect(strings(job).join(' ')).toContain('Everest');
    });

    it(`${locale}: the MCP server names Claude, Copilot and Cursor as examples`, () => {
      const mcp = jobNamed(locale, 'AllVue').x.projects.find(
        (p) => p.id === 'mcp-server-for-everest',
      );
      expect(mcp?.highlights[0]).toMatch(/\(Claude, Copilot, Cursor\)/);
      expect(mcp?.highlights[0]).toMatch(/MCP/);
    });
  }
});

/** The receipt-reading point, word for word, in each language (owner, 2026-12-23). */
const RECEIPT_READING = {
  en: 'Receipt reading from photos, from text recognition to categorised budget lines',
  uk: 'Читання чеків із фото — від розпізнавання тексту до рядків бюджету, розкладених за категоріями',
} as const;

describe('criterion 5 · MP-CV-07 · the independent entry', () => {
  for (const locale of locales) {
    const independent = jobNamed(
      locale,
      locale === 'en' ? 'Independent developer' : 'Незалежний розробник',
    );
    const all = strings(independent);

    it(`${locale}: hosting appears only as Google Cloud`, () => {
      const clouds = all.flatMap((t) => t.match(/[\p{L}-]*\s*(cloud|хмар)\p{L}*/giu) ?? []);
      expect(clouds.length).toBeGreaterThan(0);
      expect(clouds.map((c) => c.trim())).toEqual(clouds.map(() => 'Google Cloud'));
      const elsewhere =
        /\b(AWS|Azure|Amazon|Oracle|Hetzner|DigitalOcean|Heroku|Vercel|Netlify|Fly\.io)\b|host|server|хост|сервер|machine|машин|\bhome\b|домаш|on-prem|self-host/i;
      expect(all.filter((t) => elsewhere.test(t))).toEqual([]);
    });

    it(`${locale}: receipt reading only in the approved general words`, () => {
      const points = independent.x.projects.flatMap((p) => p.highlights);
      const recognition = points.filter((t) => /recogni|розпізна/i.test(t));
      expect(recognition).toEqual([RECEIPT_READING[locale]]);
      expect(all.filter((t) => /\bOCR\b|neural|нейрон|\bmodel|модел/i.test(t))).toEqual([]);
    });
  }
});

describe('criterion 7 · MP-PDF-02 · no phone number, no personal e-mail', () => {
  for (const locale of locales) {
    const raw = rawCv(locale);
    const text = strings(raw).join('\n');

    it(`${locale}: the only e-mail is hello@gaurastudio.com`, () => {
      expect(text.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g)).toEqual(['hello@gaurastudio.com']);
      expect(getCv(locale, PLAN_DAY).basics.email).toBe('hello@gaurastudio.com');
    });

    it(`${locale}: numbers never break: no ordinary space between digits`, () => {
      expect(text).not.toMatch(/\d[ \t]\d/);
    });

    it(`${locale}: no phone number and no phone field`, () => {
      expect(text).not.toMatch(/\+\s?\d|\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{2,4}\b/);
      expect(JSON.stringify(raw)).not.toMatch(/"phone"|"telephone"|"mobile"/i);
    });
  }
});
