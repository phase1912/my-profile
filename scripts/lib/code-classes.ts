import type { ShikiConfig } from 'astro';
import type { Element, ElementContent, Root } from 'hast';
import { ROLE_COLOURS } from './code-theme.ts';

type Transformer = NonNullable<ShikiConfig['transformers']>[number];

/** The sentinel colour a token got from `codeTheme`: `color:#ff0001`. */
const COLOUR = /color:\s*(#[0-9a-f]{6})/i;
const ROLES = new Map<string, string>(
  Object.entries(ROLE_COLOURS).map(([role, hex]) => [hex, role]),
);
/** The languages a post names by their file extension, as a reader knows them. */
const LANGUAGE_NAMES: Record<string, string> = { cs: 'c#', csharp: 'c#', ts: 'ts', js: 'js' };

/** Turns an element's `style` into a `code-<role>` class and drops it (the CSP allows none). */
function classify(node: Element): void {
  const style = node.properties['style'];
  if (typeof style !== 'string') return;
  delete node.properties['style'];
  const role = ROLES.get(COLOUR.exec(style)?.[1]?.toLowerCase() ?? '');
  if (!role) return;
  const known = node.properties['className'];
  node.properties['className'] = [
    ...(Array.isArray(known) ? known.map(String) : []),
    `code-${role}`,
  ];
}

const walk = (node: Root | Element, visit: (element: Element) => void): void => {
  for (const child of node.children) {
    if (child.type !== 'element') continue;
    visit(child);
    walk(child, visit);
  }
};

const text = (value: string): ElementContent => ({ type: 'text', value });
const span = (className: string, value: string): Element => ({
  type: 'element',
  tagName: 'span',
  properties: { className: [className] },
  children: [text(value)],
});

/** The file name a fence names: ```` ```cs title="Money.cs" ````. */
const titleOf = (meta: string | undefined): string => /title="([^"]*)"/.exec(meta ?? '')?.[1] ?? '';

/**
 * Shiki's output made fit for a page with no inline styles (MP-POST-04): every `style` is
 * removed, a token's role (its sentinel colour) becomes a `code-<role>` class that `src/styles/post.css`
 * colours from the tokens in both themes, and the `<pre>` is wrapped in a card with a header
 * line, the file name of the fence's `title="…"` and its language, as B-post draws it.
 */
export function codeClasses(): Transformer {
  return {
    name: 'code-classes',
    root(root) {
      walk(root, classify);
      const pre = root.children[0];
      if (pre?.type !== 'element') return;
      const lang = this.options.lang;
      const head: Element = {
        type: 'element',
        tagName: 'div',
        properties: { className: ['code-head'] },
        children: [
          span('code-title', titleOf(this.options.meta?.['__raw'])),
          span('code-lang', LANGUAGE_NAMES[lang] ?? lang),
        ],
      };
      root.children = [
        {
          type: 'element',
          tagName: 'div',
          properties: { className: ['code-card'] },
          children: [head, pre],
        },
      ];
    },
  };
}
