import { env, pipeline } from '@huggingface/transformers';
import type { AutomaticSpeechRecognitionPipeline } from '@huggingface/transformers';
import { hasVoicePack, modelPath, packBytes, packCache, readyPath, runtime, runtimePath, weights, whisperRepo, whisperRevision } from './assets';
import type { PackAsset } from './assets';
import { VoiceError } from './provider';
import type { Reply, Request } from './protocol';

const scope=self as unknown as {
  postMessage(reply:Reply):void;
  onmessage:((event:MessageEvent<Request>)=>void)|null;
};
let transcribe:AutomaticSpeechRecognitionPipeline|undefined;

function remoteModel(name:string) {
  return 'https://huggingface.co/'+whisperRepo+'/resolve/'+whisperRevision+'/'+name;
}

async function readDownload(url:string,file:PackAsset,onChunk:(size:number)=>void) {
  const response=await fetch(url,{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',
    signal:AbortSignal.timeout(120000)});
  if(!response.ok||!response.body) throw new VoiceError('download');
  const reader=response.body.getReader();
  const content=new Uint8Array(file.bytes);
  let downloaded=0;
  try {
    for(;;) {
      const {value,done}=await reader.read();
      if(done) break;
      if(downloaded+value.length>content.length) throw new VoiceError('download');
      content.set(value,downloaded);
      downloaded+=value.length;
      onChunk(downloaded);
    }
  } finally {
    await reader.cancel().catch(()=>{});
    reader.releaseLock();
  }
  if(content.length!==downloaded) throw new VoiceError('download');
  if(file.sha256) {
    const digest=await crypto.subtle.digest('SHA-256',content);
    const actual=Array.from(new Uint8Array(digest),part=>part.toString(16).padStart(2,'0')).join('');
    if(actual!==file.sha256) throw new VoiceError('download');
  }
  return content;
}

async function install(cache:Cache) {
  const files=[
    ...weights.map(file=>({file,local:modelPath+file.name,remote:remoteModel(file.name)})),
    ...runtime.map(file=>({file,local:runtimePath+file.name,remote:runtimePath+file.name}))
  ];
  const existing=new Set((await cache.keys()).map(request=>new URL(request.url).pathname));
  const missing=files.filter(item=>!existing.has(item.local));
  let complete=packBytes-missing.reduce((total,item)=>total+item.file.bytes,0);
  const space=await navigator.storage?.estimate().catch(()=>undefined);
  if(space?.quota!==undefined&&space.usage!==undefined&&space.quota-space.usage<packBytes-complete) {
    throw new VoiceError('storage');
  }
  scope.postMessage({type:'progress',stage:'downloading',loaded:complete});
  for(const {file,local,remote} of missing) {
    let then=0;
    let content:Uint8Array<ArrayBuffer>;
    try {
      content=await readDownload(remote,file,loaded=>{
        const now=performance.now();
        if(now-then<90 && loaded<file.bytes) return;
        then=now;
        scope.postMessage({type:'progress',stage:'downloading',loaded:complete+loaded});
      });
    } catch { throw new VoiceError('download'); }
    const mime=local.endsWith('.mjs')?'text/javascript':local.endsWith('.json')?'application/json':
      local.endsWith('.wasm')?'application/wasm':'application/octet-stream';
    try {
      await cache.put(local,new Response(content,{headers:{'Content-Type':mime,'Content-Length':String(content.length)}}));
    } catch { throw new VoiceError('storage'); }
    complete+=file.bytes;
  }
  try { await cache.put(readyPath,new Response('ready')); }
  catch { throw new VoiceError('storage'); }
}

async function prepare(download:boolean) {
  if(transcribe) return;
  if(!download&&!await hasVoicePack(caches)) throw new VoiceError('missing');
  const cache=await caches.open(packCache);
  if(download) await install(cache);
  scope.postMessage({type:'progress',stage:'initializing'});

  const [factory,binary]=await Promise.all(runtime.map(file=>cache.match(runtimePath+file.name)));
  if(!factory||!binary) throw new VoiceError('missing');
  const factoryURL=URL.createObjectURL(await factory.blob());
  try {
    env.allowRemoteModels=false;
    env.allowLocalModels=true;
    env.localModelPath=modelPath.slice(0,-whisperRepo.length-1);
    env.useBrowserCache=false;
    env.useCustomCache=false;
    env.useWasmCache=false;
    env.fetch=async input=>{
      const url=new URL(input,self.location.origin);
      if(url.origin!==self.location.origin||!url.pathname.startsWith(modelPath)) {
        throw new Error('Unexpected voice resource');
      }
      return (await cache.match(url.href))??new Response(null,{status:404});
    };
    const wasm=env.backends.onnx?.wasm;
    if(!wasm) throw new VoiceError('unavailable');
    wasm.numThreads=1;
    wasm.proxy=false;
    wasm.wasmPaths={mjs:factoryURL,wasm:new URL(runtimePath+runtime[1].name,self.location.origin).href};
    wasm.wasmBinary=new Uint8Array(await binary.arrayBuffer());
    transcribe=await pipeline('automatic-speech-recognition',whisperRepo,{dtype:'q8',device:'wasm'});
  } finally {
    URL.revokeObjectURL(factoryURL);
  }
}

scope.onmessage=async({data})=>{
  const started=performance.now();
  try {
    if(data.type==='prepare') {
      await prepare(data.download);
      scope.postMessage({type:'ready',elapsed:performance.now()-started});
      return;
    }
    const audio=data.audio;
    try {
      if(!transcribe) throw new VoiceError('missing');
      const result=await transcribe(audio,{
        language:data.locale==='ms-MY'?'malay':'english',task:'transcribe',return_timestamps:false,
        do_sample:false,max_new_tokens:18
      });
      const text=Array.isArray(result)?result[0]?.text:result.text;
      scope.postMessage({type:'text',text:text?.trim()??'',elapsed:performance.now()-started});
    } finally { audio.fill(0); }
  } catch(error) {
    const reason=error instanceof VoiceError?error.reason:data.type==='prepare'?'initialize':'error';
    if(reason==='initialize') console.warn('NYET local voice initialization failed',error);
    scope.postMessage({type:'failure',reason});
  }
};
