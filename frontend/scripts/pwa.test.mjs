import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import test from 'node:test';

test('PWA offline navigation uses a non-redirected cached page and excludes API', async () => {
  const handlers = {};
  const entries = new Map();
  const cache = {
    addAll: async paths => paths.forEach(path => entries.set(path, { ok: true, redirected: path === '/index.html', body: path })),
    match: async path => entries.get(typeof path === 'string' ? path : new URL(path.url).pathname),
  };
  const sandbox = {
    URL,
    self: { location: { origin: 'https://gatefinder.test' }, addEventListener: (name, handler) => { handlers[name] = handler; } },
    caches: { open: async () => cache, keys: async () => [], match: cache.match },
    fetch: async () => { throw new Error('Offline'); },
  };
  vm.runInNewContext(await readFile(new URL('../dist/sw.js', import.meta.url), 'utf8'), sandbox);
  let install;
  handlers.install({ waitUntil: promise => { install = promise; } });
  await install;
  let result;
  handlers.fetch({ request: { method: 'GET', url: 'https://gatefinder.test/', mode: 'navigate' }, respondWith: promise => { result = promise; } });
  assert.deepEqual(await result, { ok: true, redirected: false, body: '/' });
  for (const [method, url] of [['GET', 'https://gatefinder.test/api/departures'], ['POST', 'https://gatefinder.test/api/analyze'], ['GET', 'https://other.test/']]) {
    let intercepted = false;
    handlers.fetch({ request: { method, url }, respondWith: () => { intercepted = true; } });
    assert.equal(intercepted, false);
  }
});
