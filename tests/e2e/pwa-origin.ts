import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';

const types:Record<string,string>={'.html':'text/html','.js':'text/javascript','.css':'text/css',
  '.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp',
  '.ico':'image/x-icon','.wasm':'application/wasm','.glb':'model/gltf-binary'};

export async function testOrigin(initial:string) {
  let directory=resolve(initial),blocked='';
  const requests=new Map<string,number>();
  const server=createServer(async(request,response)=>{
    const pathname=new URL(request.url??'/','http://localhost').pathname;
    requests.set(pathname,(requests.get(pathname)??0)+1);
    if(pathname===blocked) {response.writeHead(503).end();return;}
    const filename=resolve(directory,'.'+(pathname==='/'?'/index.html':pathname));
    if(!filename.startsWith(directory+sep)) {response.writeHead(404).end();return;}
    try {
      const stats=await stat(filename);
      if(!stats.isFile()) {response.writeHead(404).end();return;}
      response.writeHead(200,{'Content-Type':types[extname(filename)]??'application/octet-stream',
        'Content-Length':stats.size,'Cache-Control':'no-store'});
      if(request.method==='HEAD') response.end();
      else createReadStream(filename).on('error',()=>response.destroy()).pipe(response);
    } catch { response.writeHead(404).end(); }
  });
  await new Promise<void>((ready,reject)=>server.once('error',reject).listen(0,'127.0.0.1',ready));
  const addr=server.address();
  if(!addr||typeof addr==='string') throw Error('No test server address');
  return {
    url:'http://127.0.0.1:'+addr.port,
    use(next:string,fail='') {directory=resolve(next);blocked=fail;},
    requests,
    close:()=>{server.closeAllConnections();return new Promise<void>((ready,reject)=>server.close(error=>error?reject(error):ready()));}
  };
}
