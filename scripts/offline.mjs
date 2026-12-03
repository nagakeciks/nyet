import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const directory=resolve('dist');
const assets=(await readdir(directory,{recursive:true,withFileTypes:true}))
  .filter(ent=>ent.isFile() && !['_headers','sw.js'].includes(ent.name))
  .map(ent=>resolve(ent.parentPath,ent.name).slice(directory.length).replaceAll('\\','/')).sort();
if(!assets.includes('/assets/models/monkey-animated.glb')) {
  throw new Error('Copy the authorized Monkey.glb to public/assets/models/monkey-animated.glb before building.');
}
const entry='/';
const optionalVoice=assets.filter(asset=>(asset.startsWith('/assets/voice-')&&asset.endsWith('.js'))||asset==='/voice-capture-v1.js');
const cacheURLs=assets.filter(asset=>!optionalVoice.includes(asset)&&!asset.startsWith('/voice-runtime/')&&!asset.startsWith('/assets/voice-')&&!asset.startsWith('/assets/ort-wasm-'))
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
const VOICE_CODE = ${JSON.stringify(optionalVoice)};
const VOICE_CACHE = 'nyet-voice-code-v1';
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(
    ASSETS.map(url => new Request(url, { cache: 'reload', redirect: 'error' }))
  )).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (/^nyet-[a-f0-9]{16}$/.test(key) && key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || request.cache === 'reload') return;
  if (VOICE_CODE.includes(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(VOICE_CACHE);
      const previous = await cache.match(request);
      if (previous) return previous;
      const response = await fetch(request);
      if (response.ok) await cache.put(request,response.clone()).catch(() => {});
      return response;
    })());
    return;
  }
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
