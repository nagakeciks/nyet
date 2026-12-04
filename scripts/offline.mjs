import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const directory=resolve('dist');
const assets=(await readdir(directory,{recursive:true,withFileTypes:true}))
  .filter(ent=>ent.isFile() && !['_headers','sw.js'].includes(ent.name))
  .map(ent=>resolve(ent.parentPath,ent.name).slice(directory.length).replaceAll('\\','/')).sort();
if(!assets.includes('/assets/models/monkey-draco.glb')) {
  throw new Error('Copy the authorized Monkey.glb to public/assets/models/monkey-draco.glb before building.');
}
if(!assets.includes('/assets/characters/noah/Noah_Cycling_Mobile.glb')) {
  throw new Error('The authored Noah GLB is missing from the production package.');
}
const entry='/';
const cacheURLs=assets
  .map(asset=>asset==='/index.html'?entry:asset);
const build=createHash('sha256');
build.update(await readFile(new URL(import.meta.url)));
for(const asset of assets) {
  build.update(asset);
  build.update(await readFile(directory+asset));
}
const key='nyet-'+build.digest('hex').slice(0,16);
await writeFile(resolve(directory,'sw.js'),`
const CACHE = ${JSON.stringify(key)};
const ENTRY = ${JSON.stringify(entry)};
const ASSETS = ${JSON.stringify(cacheURLs)};
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(
    ASSETS.map(url => new Request(url, { cache: 'reload', redirect: 'error' }))
  )).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      const oldShell = /^nyet-[a-f0-9]{16}$/.test(key) && key !== CACHE;
      const retiredSpeech = key === 'nyet-voice-code-v1' || key.startsWith('nyet-whisper-q8-v1-');
      if (oldShell || retiredSpeech) await caches.delete(key);
    }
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
    const key = request.mode === 'navigate' ? ENTRY : url.pathname;
    if (request.mode === 'navigate') return (await cache.match(key)) || fetch(request);
    try {
      return (await cache.match(key)) || fetch(request);
    } catch {
      return Response.error();
    }
  })());
});
`);
console.log('Offline package',key,cacheURLs.length+' shell assets');
