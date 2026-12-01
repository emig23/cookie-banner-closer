import { createServer, type Server } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, normalize } from 'node:path';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';

import {
  chromium,
  test as base,
  type BrowserContext,
  type Worker,
} from '@playwright/test';

const extensionPath = join(import.meta.dirname, '../../.output/chrome-mv3');
const fixturesDir = join(import.meta.dirname, '../fixtures');

interface Fixtures {
  context: BrowserContext;
  serviceWorker: Worker;
  extensionId: string;
}

interface WorkerFixtures {
  fixtureServer: string;
}

// serves tests/fixtures over http, content scripts don't run on file:// urls
async function startServer(): Promise<{ server: Server; url: string }> {
  const server = createServer(async (req, res) => {
    const name = normalize(decodeURIComponent(req.url ?? '/').slice(1));
    try {
      const html = await readFile(join(fixturesDir, name));
      res.writeHead(200, { 'content-type': 'text/html' });
      res.end(html);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const { port } = server.address() as { port: number };
  return { server, url: `http://localhost:${port}` };
}

export const test = base.extend<Fixtures, WorkerFixtures>({
  fixtureServer: [
    // eslint-disable-next-line no-empty-pattern
    async ({}, use) => {
      const { server, url } = await startServer();
      await use(url);
      server.close();
    },
    { scope: 'worker' },
  ],

  baseURL: async ({ fixtureServer }, use) => {
    await use(fixtureServer);
  },

  // eslint-disable-next-line no-empty-pattern
  context: async ({}, use) => {
    const context = await chromium.launchPersistentContext(
      await mkdtemp(join(tmpdir(), 'cbc-')),
      {
        channel: 'chromium',
        // lets you point at an installed chrome instead of playwright's
        executablePath: process.env.CHROME_PATH,
        args: [
          `--disable-extensions-except=${extensionPath}`,
          `--load-extension=${extensionPath}`,
        ],
      },
    );
    await use(context);
    await context.close();
  },

  serviceWorker: async ({ context }, use) => {
    const [worker] = context.serviceWorkers();
    await use(worker ?? (await context.waitForEvent('serviceworker')));
  },

  extensionId: async ({ serviceWorker }, use) => {
    await use(new URL(serviceWorker.url()).host);
  },
});

export const expect = test.expect;
