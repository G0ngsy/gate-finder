import { readFile, readdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const directory = new URL('../dist/', import.meta.url);
async function files(folder, prefix = '') {
  const entries = await readdir(folder, { withFileTypes: true });
  const nested = await Promise.all(entries.map(entry => entry.isDirectory()
    ? files(new URL(`${entry.name}/`, folder), `${prefix}${entry.name}/`)
    : [`/${prefix}${entry.name}`]));
  return nested.flat();
}
let html = await readFile(new URL('index.html', directory), 'utf8');
html = html.replace('<html lang="en">', '<html lang="ko">');
html = html.replace('</head>', '<meta name="theme-color" content="#FFFCF7"><meta name="description" content="항공권 또는 편명으로 인천공항 최신 게이트를 확인하세요."><link rel="manifest" href="/manifest.webmanifest"><link rel="apple-touch-icon" href="/icon-192.png"></head>');
html = html.replace('</body>', '<script>if("serviceWorker" in navigator){window.addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(()=>{}))}</script></body>');
await writeFile(new URL('index.html', directory), html);
await writeFile(new URL('manifest.webmanifest', directory), JSON.stringify({
  name: 'GateFinder · 인천공항 게이트 안내', short_name: 'GateFinder', lang: 'ko',
  start_url: '/', scope: '/', display: 'standalone', background_color: '#FFFCF7', theme_color: '#FFFCF7',
  icons: [192, 512].map(size => ({ src: `/icon-${size}.png`, sizes: `${size}x${size}`, type: 'image/png', purpose: 'any' })),
}));
const buildFiles = (await files(directory)).filter(file => !/\.(map)$/.test(file) && file !== '/sw.js');
// Static hosts commonly redirect /index.html; redirected responses cannot be
// returned for an offline navigation. Cache the non-redirecting root instead.
const assets = buildFiles.map(file => file === '/index.html' ? '/' : file);
const hash = createHash('sha256');
for (const asset of buildFiles) hash.update(await readFile(new URL(`.${asset}`, directory)));
const version = `gatefinder-v2-${hash.digest('hex').slice(0, 12)}`;
await writeFile(new URL('sw.js', directory), `
const CACHE = ${JSON.stringify(version)};
const FILES = ${JSON.stringify(assets)};
self.addEventListener('install', event => event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES))));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('gatefinder-') && key !== CACHE).map(key => caches.delete(key))))));
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).catch(() => caches.open(CACHE).then(cache => cache.match('/'))));
  } else if (FILES.includes(url.pathname)) {
    event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request)));
  }
});
`);
console.log(`PWA ready: ${assets.length} static assets, ${version}`);
