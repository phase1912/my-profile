import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { headersFor, parseHeaders } from '../scripts/lib/pages-headers.ts';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.json': 'application/json',
  '.pdf': 'application/pdf',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

/** The beacon tag Cloudflare Web Analytics adds to every page once the owner switches it on. */
export const BEACON_TAG =
  '<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon=\'{"token":"test"}\'></script>';

/** A running copy of the built site served the way Cloudflare Pages serves it. */
export interface StaticSite {
  url: string;
  close: () => Promise<void>;
}

/**
 * The file a path is answered with, Pages-style, and its status; null means redirect to the
 * same path with a trailing `/`.
 */
function resolve(root: string, path: string): { file: string; status: number } | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(path);
  } catch {
    decoded = '/%invalid%';
  }
  const safe = normalize(decoded).replace(/^(\.\.[/\\])+/, '');
  const candidate = join(root, safe);
  if (existsSync(candidate) && statSync(candidate).isDirectory()) {
    if (!safe.endsWith('/')) return null;
    const index = join(candidate, 'index.html');
    if (existsSync(index)) return { file: index, status: 200 };
  } else if (existsSync(candidate)) {
    return { file: candidate, status: 200 };
  }
  const notFound = join(root, '404.html');
  // Without a 404 page Pages answers every unknown address with the home page and 200.
  if (!existsSync(notFound)) return { file: join(root, 'index.html'), status: 200 };
  return { file: notFound, status: 404 };
}

/**
 * Serves `root` (the built `dist/`) with the headers of its `_headers` file applied, unknown
 * addresses answered by `404.html` with status 404, and `inject` added before `</body>` of
 * every page (the analytics beacon, as Cloudflare adds it). Listens on the first free port
 * from 4340.
 */
export async function startStaticSite(root: string, inject = ''): Promise<StaticSite> {
  const rules = parseHeaders(readFileSync(join(root, '_headers'), 'utf8'));
  const server = createServer((request, response) => {
    const path = new URL(request.url ?? '/', 'http://localhost').pathname;
    const found = resolve(root, path);
    for (const [name, value] of Object.entries(headersFor(rules, path))) {
      response.setHeader(name, value);
    }
    if (found === null) {
      response.writeHead(308, { location: `${path}/` }).end();
      return;
    }
    const type = TYPES[extname(found.file)] ?? 'application/octet-stream';
    let body: Buffer | string = readFileSync(found.file);
    if (inject && type.startsWith('text/html')) {
      const html = body.toString('utf8');
      body = html.includes('</body>') ? html.replace('</body>', `${inject}</body>`) : html + inject;
    }
    response.writeHead(found.status, { 'content-type': type }).end(body);
  });
  const port = await listen(server, 4340);
  return {
    url: `http://127.0.0.1:${port}`,
    close: () => new Promise((done) => server.close(() => done())),
  };
}

/**
 * Listens on `port`, or the next free one when it is taken. A taken port's listeners are
 * removed before the next try, so many servers at once (the home tests start four) never pile
 * them up on one server.
 */
function listen(server: Server, port: number): Promise<number> {
  return new Promise((done, fail) => {
    const onListening = (): void => {
      server.off('error', onError);
      done(port);
    };
    const onError = (error: NodeJS.ErrnoException): void => {
      server.off('listening', onListening);
      if (error.code === 'EADDRINUSE' && port < 4400) done(listen(server, port + 1));
      else fail(error);
    };
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(port, '127.0.0.1');
  });
}
