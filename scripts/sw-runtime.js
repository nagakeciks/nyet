/* BUNDLE is injected by the production build. */
const SHELL='nyet-shell-'+BUNDLE.build;
const SHARED='nyet-shared-assets-v1';
const PROFILE='nyet-cache-profile-v1';
const ACTIVE='/__nyet_active';
const INVENTORY='/__nyet_inventory';
const marker=id=>'/__nyet_world_'+id;
const worldIds=Object.keys(BUNDLE.worlds);
const shellURLs=new Set(BUNDLE.shell);
const required=new Set(Object.values(BUNDLE.worlds).flat());
const assets=new Map();
const downloads=new Map();
let applying=false;

function key(path,revision=BUNDLE.revisions[path]) {
  return path+'?nyet-rev='+revision;
}
async function validate(response,path) {
  if(!response||response.status!==200||response.redirected) throw Error('Unavailable asset '+path);
  const hash=await crypto.subtle.digest('SHA-256',await response.clone().arrayBuffer());
  const bytes=Array.from(new Uint8Array(hash),byte=>byte.toString(16).padStart(2,'0')).join('');
  if(bytes!==BUNDLE.revisions[path]) throw Error('Asset revision mismatch '+path);
  return response;
}

async function pull(path,legacy) {
  const cache=await caches.open(SHARED);
  const existing=await cache.match(key(path));
  if(existing) return existing;
  const copied=legacy&&await legacy.match(path);
  const response=await (copied?validate(copied,path).catch(()=>null):null)||
    await validate(await fetch(path,{cache:'no-cache',redirect:'error'}),path);
  try {await cache.put(key(path),response.clone());}
  catch { /* Online play can use the response when storage is full. */ }
  return response;
}
async function asset(path,legacy) {
  if(!assets.has(path)) assets.set(path,pull(path,legacy).finally(()=>assets.delete(path)));
  return (await assets.get(path)).clone();
}
async function hasWorld(id,manifest=BUNDLE) {
  const shell=await caches.open('nyet-shell-'+manifest.build);
  if(!await shell.match(marker(id))) return false;
  const shared=await caches.open(SHARED);
  return (await Promise.all(manifest.worlds[id].map(path=>shared.match(key(path,manifest.revisions[path]))))).every(Boolean);
}
function download(id,legacy) {
  if(!downloads.has(id)) downloads.set(id,(async()=>{
    if(await hasWorld(id)) return;
    for(const path of BUNDLE.worlds[id]) await asset(path,legacy);
    const shared=await caches.open(SHARED);
    for(const path of BUNDLE.worlds[id]) if(!await shared.match(key(path))) throw Error('Download incomplete');
    await (await caches.open(SHELL)).put(marker(id),new Response('ready'));
  })().finally(()=>downloads.delete(id)));
  return downloads.get(id);
}
async function current() {
  return (await (await caches.open(PROFILE)).match(ACTIVE))?.json()??null;
}
async function previousDownloads() {
  const active=await current();
  if(active?.build===BUNDLE.build) return {worlds:[]};
  if(active?.build) {
    const previous=await caches.open('nyet-shell-'+active.build);
    const manifest=await (await previous.match(INVENTORY))?.json();
    if(manifest) {
      const valid=await Promise.all(worldIds.map(async id=>[id,manifest.worlds[id]&&await hasWorld(id,manifest)]));
      return {worlds:valid.filter(([,ready])=>ready).map(([id])=>id)};
    }
  }
  for(const name of await caches.keys()) {
    if(!/^nyet-[a-f0-9]{16}$/.test(name)) continue;
    const legacy=await caches.open(name);
    if(await legacy.match('/')&&await legacy.match('/assets/models/monkey-draco.glb')&&
      await legacy.match('/assets/characters/noah/Noah_Cycling_Mobile.glb')) return {worlds:worldIds,legacy};
  }
  return {worlds:[]};
}

self.addEventListener('install',event=>event.waitUntil((async()=>{
  const shell=await caches.open(SHELL);
  try {
    await Promise.all(BUNDLE.shell.map(async path=>{
      const response=await validate(await fetch(path,{cache:'reload',redirect:'error'}),path);
      await shell.put(path,response);
    }));
    const previous=await previousDownloads();
    for(const id of previous.worlds) await download(id,previous.legacy);
    await shell.put(INVENTORY,Response.json(BUNDLE));
  } catch(error) {
    await caches.delete(SHELL);
    throw error;
  }
})()));

async function cleanup(previous) {
  const keep=new Set([SHELL,previous&&'nyet-shell-'+previous]);
  const revisions=new Set([...required].map(path=>key(path)));
  if(previous&&previous!==BUNDLE.build) {
    const shell=await caches.open('nyet-shell-'+previous);
    const manifest=await (await shell.match(INVENTORY))?.json();
    if(manifest) for(const path of Object.values(manifest.worlds).flat()) {
      revisions.add(key(path,manifest.revisions[path]));
    }
  }
  for(const name of await caches.keys()) {
    const old=/^nyet-(?:shell-)?[a-f0-9]{16}$/.test(name)&&!keep.has(name);
    if(old||name==='nyet-voice-code-v1'||name.startsWith('nyet-whisper-q8-v1-')) await caches.delete(name);
  }
  const shared=await caches.open(SHARED);
  for(const request of await shared.keys()) {
    const {pathname,search}=new URL(request.url);
    if(!revisions.has(pathname+search)) await shared.delete(request);
  }
}
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const last=await current();
  await (await caches.open(PROFILE)).put(ACTIVE,Response.json({
    build:BUNDLE.build,previous:last?.build!==BUNDLE.build?last?.build:last?.previous
  }));
  await self.clients.claim();
  // A failed cleanup leaves an extra cache and has no effect on the active release.
  await cleanup(last?.build??last?.previous).catch(()=>{});
})()));

function prepareClient(client) {
  return new Promise(resolve=>{
    const channel=new MessageChannel();
    const finish=ready=>{clearTimeout(timeout);channel.port1.close();resolve(ready);};
    const timeout=setTimeout(()=>finish(false),3500);
    channel.port1.onmessage=event=>finish(event.data?.ready===true);
    try {client.postMessage({type:'NYET_PREPARE',build:BUNDLE.build},[channel.port2]);}
    catch {finish(false);}
  });
}
const windows=()=>self.clients.matchAll({type:'window',includeUncontrolled:true});
function signal(clients,type) {
  for(const client of clients) {
    try {client.postMessage({type,build:BUNDLE.build});} catch { /* The client may have closed after discovery. */ }
  }
}
async function approve() {
  if(applying) return;
  applying=true;
  let clients=[];
  let committed=false;
  try {
    clients=await windows();
    const votes=await Promise.all(clients.map(prepareClient));
    if(!votes.every(Boolean)) return;
    const stable=async()=> (await windows()).every(client=>clients.some(previous=>client.id===previous.id));
    if(!await stable()) return;
    signal(clients,'NYET_COMMIT');
    await new Promise(resolve=>setTimeout(resolve,450));
    if(!await stable()) return;
    await self.skipWaiting();
    committed=true;
  } finally {
    if(!committed) signal(clients,'NYET_CANCEL');
    applying=false;
  }
}

self.addEventListener('message',event=>{
  const message=event.data;
  switch(message?.type) {
    case 'NYET_APPLY':
      if(message.build!==BUNDLE.build) event.waitUntil(approve());
      break;
    case 'NYET_INFO':
      event.waitUntil((async()=>{
        const availability=await Promise.all(worldIds.map(async id=>[id,await hasWorld(id)]));
        event.ports[0]?.postMessage({build:BUNDLE.build,worlds:availability.filter(([,ready])=>ready).map(([id])=>id)});
      })());
      break;
    case 'NYET_DOWNLOAD':
      if(message.build!==BUNDLE.build||!worldIds.includes(message.world)) {
        event.ports[0]?.postMessage({ok:false});
        break;
      }
      event.waitUntil(download(message.world).then(
        ()=>event.ports[0]?.postMessage({ok:true}),()=>event.ports[0]?.postMessage({ok:false})
      ));
      break;
  }
});

async function pinnedAsset(path,request) {
  if(shellURLs.has(path)) return (await (await caches.open(SHELL)).match(path))||
    validate(await fetch(request),path);
  if(required.has(path)) return asset(path);
  // Keep existing fingerprinted modules usable during the brief controller transition.
  const previous=(await current())?.previous;
  if(previous&&/^[a-z0-9/_-]+-[a-z0-9_-]{8}\.(?:js|css|wasm)$/i.test(path)) {
    const shell=await caches.open('nyet-shell-'+previous);
    const manifest=await (await shell.match(INVENTORY))?.json();
    const old=await shell.match(path)||
      manifest?.revisions[path]&&await (await caches.open(SHARED)).match(key(path,manifest.revisions[path]));
    if(old) return old;
  }
  return fetch(request);
}

self.addEventListener('fetch',event=>{
  const request=event.request;
  const url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==self.location.origin) return;
  const path=url.pathname;
  if(request.mode==='navigate'&&(path==='/'||path==='/index.html')) {
    event.respondWith((async()=> (await (await caches.open(SHELL)).match('/'))||validate(await fetch(request),'/'))()
      .catch(()=>Response.error()));
    return;
  }
  if(path.startsWith('/assets/')||shellURLs.has(path)) {
    event.respondWith(pinnedAsset(path,request).catch(()=>Response.error()));
  }
});
