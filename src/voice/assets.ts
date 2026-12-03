export const whisperRepo='onnx-community/whisper-tiny';
export const whisperRevision='ff4177021cc41f7db950912b73ea4fdf7d01d8e7';
export const ortVersion='1.31.0-dev.20260914-8d85527a0';
export const runtimePath='/voice-runtime/'+ortVersion+'/';
export const packCache='nyet-whisper-q8-v1-'+whisperRevision+'-'+ortVersion;
export const codeCache='nyet-voice-code-v1';
export const capturePath='/voice-capture-v1.js';
export const modelPath='/voice-cache/'+whisperRevision+'/'+whisperRepo+'/';

export interface PackAsset { name:string; bytes:number; sha256?:string }
export const weights:PackAsset[]=[
  {name:'config.json',bytes:2243},
  {name:'generation_config.json',bytes:3772},
  {name:'preprocessor_config.json',bytes:339},
  {name:'tokenizer.json',bytes:2480466},
  {name:'tokenizer_config.json',bytes:282683},
  {name:'onnx/encoder_model_quantized.onnx',bytes:10124990,sha256:'2af4a414ca47aa30f61246017e5fe82b0a8d229281d1255ba666a2a7f6b84d19'},
  {name:'onnx/decoder_model_merged_quantized.onnx',bytes:30719241,sha256:'25e807a962b6349356d0ea5d0dfe530b7e5bf0e2a484aeca0359d03143faddd3'},
];
export const runtime:PackAsset[]=[
  {name:'ort-wasm-simd-threaded.mjs',bytes:24381},
  {name:'ort-wasm-simd-threaded.wasm',bytes:14264838}
];
export const packBytes=[...weights,...runtime].reduce((bytes,file)=>bytes+file.bytes,0);
export const readyPath='/voice-cache/'+whisperRevision+'/'+ortVersion+'/ready';

export async function hasVoicePack(storage:CacheStorage) {
  if(!(await storage.has(packCache))) return false;
  const cache=await storage.open(packCache);
  if(!(await cache.match(readyPath))) return false;
  const keys=new Set((await cache.keys()).map(request=>new URL(request.url).pathname));
  return weights.every(file=>keys.has(modelPath+file.name))&&runtime.every(file=>keys.has(runtimePath+file.name));
}
