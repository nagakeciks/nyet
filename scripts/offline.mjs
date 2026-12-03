import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const directory=resolve('dist');
const assets=(await readdir(directory,{recursive:true,withFileTypes:true}))
  .filter(ent=>ent.isFile() && !['_headers','sw.js'].includes(ent.name))
  .map(ent=>resolve(ent.parentPath,ent.name).slice(directory.length).replaceAll('\\','/')).sort();
if(!assets.includes('/assets/models/monkey.glb')) {
  throw new Error('Copy the authorized Monkey.glb to public/assets/models/monkey.glb before building.');
}
const build=createHash('sha256');
for(const asset of assets) {
  build.update(asset);
  build.update(await readFile(directory+asset));
}
const key='nyet-'+build.digest('hex').slice(0,16);
await writeFile(resolve(directory,'sw.js'),`
const CACHE = ${JSON.stringify(key)};
const ASSETS = ${JSON.stringify(assets)};
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(
    ASSETS.map(url => new Request(url, { cache: 'reload' }))
  )));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('nyet-') && key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || request.cache === 'reload') return;
  if (request.mode !== 'navigate' && !ASSETS.includes(url.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = request.mode === 'navigate' ? '/index.html' : url.pathname;
    if (request.mode === 'navigate') return (await cache.match(key)) || fetch(request);
    try {
      return (await cache.match(key)) || fetch(request);
    } catch {
      return Response.error();
    }
  })());
});
`);
console.log('Offline package',key,assets.length+' assets');
