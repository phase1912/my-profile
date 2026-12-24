import type { BrowserContextOptions, Page, TestInfo } from '@playwright/test';
import { boardColumns, type BoardColumn } from '../src/lib/board';
import type { Locale } from '../src/i18n';
import { taskTitle } from '../src/lib/tasks';
import { fixture } from './tasks-data';

// What the three board scenarios and the writing scenario of epic 3 (e2e/epic3.spec.ts) read:
// the board's expected cards from the fixture feed, a phone's context, and the RSS document.

/** The board's columns after the fixture's tasks pass the app and kind a filter keeps. */
export function expectedBoard(app?: string, kind?: string): BoardColumn[] {
  return boardColumns(fixture().tasks).map(({ status, tasks }) => ({
    status,
    tasks: tasks.filter((task) => (!app || task.app === app) && (!kind || task.kind === kind)),
  }));
}

/** The titles each column holds in a language, as the page words them. */
export function expectedTitles(board: BoardColumn[], locale: Locale): string[][] {
  return board.map(({ tasks }) => tasks.map((task) => taskTitle(task, locale).text));
}

/** The project's device (size, touch, user agent), as a 375 px touch phone, for a fresh context. */
export function phoneOf(info: TestInfo): BrowserContextOptions {
  const { userAgent, deviceScaleFactor, isMobile } = info.project.use;
  const options = { userAgent, deviceScaleFactor, isMobile };
  const kept = Object.fromEntries(Object.entries(options).filter(([, v]) => v !== undefined));
  return { ...kept, viewport: { width: 375, height: 812 }, hasTouch: true };
}

/** An RSS document read in the page: whether it parses, its root and every item's words. */
export interface ReadFeed {
  type: string;
  broken: number;
  root: string;
  version: string | null;
  items: { title: string; link: string; date: string }[];
}

/** Fetches `address` in the open page and parses it as XML. */
export function readFeed(page: Page, address: string): Promise<ReadFeed> {
  return page.evaluate(async (path) => {
    const response = await fetch(path);
    const doc = new DOMParser().parseFromString(await response.text(), 'application/xml');
    const text = (parent: Element, name: string): string =>
      parent.getElementsByTagName(name)[0]?.textContent ?? '';
    return {
      type: response.headers.get('content-type') ?? '',
      broken: doc.getElementsByTagName('parsererror').length,
      root: doc.documentElement.tagName,
      version: doc.documentElement.getAttribute('version'),
      items: [...doc.getElementsByTagName('item')].map((item) => ({
        title: text(item, 'title'),
        link: text(item, 'link'),
        date: text(item, 'pubDate'),
      })),
    };
  }, address);
}
