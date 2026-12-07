import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const output=resolve(process.argv[2]??'dist');
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const file=path=>resolve(output,path.slice(1));
const read=path=>readFile(file(path));
const graph=JSON.parse(await read('/.vite/manifest.json'));
const packageInfo=JSON.parse(await readFile(new URL('../package.json',import.meta.url)));
const template=await readFile(new URL('./sw-runtime.js',import.meta.url),'utf8');
await rm(file('/.vite/manifest.json'));
await rm(file('/icons/icon-master.png'),{force:true});
await Promise.all(['/PWA.png','/Menu.png','/assets/characters/dinosaurs/brachiosaurus.glb',
  '/assets/characters/dinosaurs/stegosaurus.glb'].map(path=>rm(file(path),{force:true})));

const files=(await readdir(output,{recursive:true,withFileTypes:true}))
  .filter(entry=>entry.isFile()&&!['_headers','sw.js','version.json'].includes(entry.name))
  .map(entry=>resolve(entry.parentPath,entry.name).slice(output.length).replaceAll('\\','/')).sort();
const input=new Map(await Promise.all(files.map(async path=>[path,sha(await read(path))])));
const releasedAt=process.env.NYET_RELEASE_AT??new Date().toISOString();
const hash=createHash('sha256').update(template).update(await readFile(new URL(import.meta.url)))
  .update(packageInfo.version).update(releasedAt).update(process.env.NYET_RELEASE_LABEL??'');
for(const [url,revision] of input) hash.update(url).update(revision);
const build=hash.digest('hex').slice(0,16);
const version={version:packageInfo.version,buildId:build,releasedAt};
const html=(await read('/index.html')).toString()
  .replace('name="nyet-build" content="development"','name="nyet-build" content="'+build+'"')
  .replace('name="nyet-version" content="dev"','name="nyet-version" content="'+version.version+'"');
await writeFile(file('/index.html'),html);
await writeFile(file('/version.json'),JSON.stringify(version,null,2)+'\n');
input.delete('/index.html');
input.set('/',sha(html));
input.set('/version.json',sha(await read('/version.json')));

const graphAssets=(key,result=new Set(),visited=new Set())=>{
  if(visited.has(key)) return result;
  visited.add(key);
  const node=graph[key];
  if(!node) throw new Error('Build manifest is missing '+key);
  for(const asset of [node.file,...(node.css??[]),...(node.assets??[])]) result.add('/'+asset);
  for(const imported of node.imports??[]) graphAssets(imported,result,visited);
  return result;
};
const entry=Object.keys(graph).find(key=>graph[key].isEntry);
if(!entry) throw new Error('No application entry in the build manifest');
const shell=new Set(['/', '/version.json','/manifest.webmanifest','/favicon.ico',...graphAssets(entry),
  ...files.filter(name=>name.startsWith('/icons/')||name.startsWith('/assets/worlds/')||name.startsWith('/assets/brand/')||name.startsWith('/assets/portraits/'))]);
const character=['/assets/models/monkey-draco.glb','/assets/characters/noah/Noah.glb'];
const draco=files.filter(path=>/\/draco_(?:decoder|wasm_wrapper)(?:[.-][^/]+)+$/.test(path));
for(const path of draco) shell.delete(path);
const shared=[...character,...draco];
const bike=['/assets/characters/noah/Noah_Cycling_Mobile.glb',...graphAssets('src/characters/noah/noah.ts')];
const playground=['/assets/characters/noah/Noah_Playground.glb'];
const dinosaurModels=['brachiosaurus_corrected.glb','stegosaurus_corrected.glb','triceratops.glb','Baby_T_Rex.glb','Mother_T_Rex.glb']
  .map(file=>'/assets/characters/dinosaurs/'+file);
const worlds=Object.fromEntries(Object.entries({jungle:'world',beach:'beach-world',island:'island-world',dinosaur:'dinosaur-world',playground:'playground-world'}).map(([id,chunk])=>[
  id,[...new Set([...shared,...graphAssets('src/'+chunk+'.ts'),...(id==='playground'?playground:bike),...(id==='dinosaur'?dinosaurModels:[])])].filter(path=>!shell.has(path))
]));
for(const path of [...shell,...Object.values(worlds).flat()]) {
  if(!input.has(path)) throw new Error('Release asset is missing '+path);
}
for(const path of ['/assets/decoders/draco/draco_decoder.js','/assets/decoders/draco/draco_decoder.wasm',
  '/assets/decoders/draco/draco_wasm_wrapper.js']) if(!shared.includes(path)) throw new Error('Missing decoder '+path);

const bundle={build,shell:[...shell],worlds,revisions:Object.fromEntries(input)};
await writeFile(file('/sw.js'),'const BUNDLE = '+JSON.stringify(bundle)+';\n'+template);
const immutable=[...new Set(Object.values(graph).flatMap(node=>[node.file,...(node.css??[]),...(node.assets??[])]))]
  .filter(path=>/-[A-Za-z0-9_-]{8}\.(?:js|css|wasm|png|webp)$/.test(path))
  .map(path=>'/'+path+'\n  Cache-Control: public, max-age=31536000, immutable').join('\n');
await writeFile(file('/_headers'),(await read('/_headers')).toString().trimEnd()+'\n'+immutable+'\n');
await mkdir(resolve(output,'.vite'),{recursive:true});
console.log('NYET '+version.version+' '+build+' • '+shell.size+' menu files • '+Object.entries(worlds).map(([id,paths])=>
  id+' '+paths.length+' on-demand files').join(', '));
