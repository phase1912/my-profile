import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, normalize, sep } from 'node:path';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};

/** A folder served over HTTP on the loopback address, until `close`. */
export interface ServedDir {
  url: string;
  close: () => Promise<void>;
}

/** The file a request path names inside `root` (`/a/` → `a/index.html`); null outside it. */
async function fileFor(root: string, path: string): Promise<string | null> {
  const safe = normalize(decodeURIComponent(path));
  const file = join(
    root,
    safe.endsWith(sep) || safe.endsWith('/') ? join(safe, 'index.html') : safe,
  );
  if (!file.startsWith(root)) return null;
  try {
    return (await stat(file)).isFile() ? file : null;
  } catch {
    return null;
  }
}

/**
 * Serves the built site to the browser that prints the CV PDFs during the build (MP-PDF-04):
 * plain files from `root` on 127.0.0.1 and a free port, 404 for anything else. Nothing
 * outside the machine can reach it, and it lives only while the PDFs print.
 */
export async function serveDir(root: string): Promise<ServedDir> {
  const server = createServer((request, response) => {
    const path = new URL(request.url ?? '/', 'http://localhost').pathname;
    fileFor(root, path)
      .then(async (file) => {
        if (file === null) return response.writeHead(404).end();
        const type = TYPES[extname(file)] ?? 'application/octet-stream';
        return response.writeHead(200, { 'content-type': type }).end(await readFile(file));
      })
      .catch(() => response.writeHead(500).end());
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    close: () => new Promise((done) => server.close(() => done())),
  };
}
