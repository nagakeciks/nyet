import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import { runtime, runtimePath, ortVersion } from './src/voice/assets';

function voiceRuntime():Plugin {
  const require=createRequire(import.meta.url);
  const dist=dirname(require.resolve('onnxruntime-web'));
  const packageInfo=JSON.parse(readFileSync(resolve(dist,'../package.json'),'utf8')) as {version:string};
  if(packageInfo.version!==ortVersion) throw new Error('Verify voice runtime sizes before upgrading ONNX Runtime.');
  const files=new Map(runtime.map(({name,bytes})=>{
    const body=readFileSync(resolve(dist,name));
    if(body.byteLength!==bytes) throw new Error('Unexpected voice runtime size: '+name);
    return [runtimePath+name,body] as const;
  }));
  return {
    name:'nyet-local-voice-runtime',
    configureServer(server) {
      server.middlewares.use((req,res,next)=>{
        const url=req.url?.split('?')[0]??'';
        const file=files.get(url);
        if(!file) return next();
        res.setHeader('Content-Type',url.endsWith('.wasm')?'application/wasm':'text/javascript');
        res.end(file);
      });
    },
    generateBundle() {
      for(const [filename,source] of files) this.emitFile({type:'asset',fileName:filename.slice(1),source});
      const transformersDist=dirname(require.resolve('@huggingface/transformers'));
      this.emitFile({type:'asset',fileName:runtimePath.slice(1)+'transformers-LICENSE',
        source:readFileSync(resolve(transformersDist,'../LICENSE'))});
    }
  };
}

export default defineConfig({
  plugins:[voiceRuntime()],
  resolve:{alias:[{find:'onnxruntime-web/webgpu',replacement:'onnxruntime-web/wasm'}]},
  worker:{format:'es',rollupOptions:{output:{
    entryFileNames:'assets/voice-[name]-[hash].js',chunkFileNames:'assets/voice-[name]-[hash].js',
    assetFileNames:'assets/voice-[name]-[hash][extname]'
  }}},
  server:{watch:{ignored:['**/.tooling/**','**/test-results/**']}},
  build:{sourcemap:false,chunkSizeWarningLimit:700}
});
