import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const [source,output,encoder='cwebp']=process.argv.slice(2);
if(!source||!output) throw new Error('Usage: node scripts/dinosaur-textures.mjs source-directory output-directory [cwebp]');
const workspace=mkdtempSync(join(tmpdir(),'nyet-dinosaurs-'));
const extension='EXT_texture_webp';
const pad=(buffer,value=0)=>Buffer.concat([buffer,Buffer.alloc((4-buffer.length%4)%4,value)]);

try {
  for(const name of ['brachiosaurus.glb','stegosaurus.glb','triceratops.glb']) {
    const original=readFileSync(resolve(source,name));
    const jsonLength=original.readUInt32LE(12);
    const gltf=JSON.parse(original.toString('utf8',20,20+jsonLength));
    const binary=original.subarray(28+jsonLength);
    const replacements=new Map();
    for(const [index,image] of gltf.images.entries()) {
      const view=gltf.bufferViews[image.bufferView];
      const start=view.byteOffset??0;
      const diffuse=image.mimeType==='image/jpeg';
      const input=join(workspace,'source-'+index+(diffuse?'.jpg':'.png'));
      const target=join(workspace,'target-'+index+'.webp');
      writeFileSync(input,binary.subarray(start,start+view.byteLength));
      const result=spawnSync(encoder,['-quiet','-resize','1024','1024',
        ...(diffuse?['-q','87']:['-lossless','-z','6']),input,'-o',target],{stdio:'inherit'});
      if(result.error||result.status!==0) throw result.error??new Error('Texture encoding failed for '+name);
      replacements.set(image.bufferView,readFileSync(target));
      image.mimeType='image/webp';
    }
    for(const texture of gltf.textures) {
      texture.extensions={...texture.extensions,[extension]:{source:texture.source}};
      delete texture.source;
    }
    gltf.extensionsUsed=[...new Set([...(gltf.extensionsUsed??[]),extension])];
    gltf.extensionsRequired=[...new Set([...(gltf.extensionsRequired??[]),extension])];
    let offset=0;
    const blocks=gltf.bufferViews.map((view,index)=>{
      const start=view.byteOffset??0;
      const bytes=replacements.get(index)??binary.subarray(start,start+view.byteLength);
      const block=pad(bytes);
      view.byteOffset=offset;view.byteLength=bytes.length;offset+=block.length;
      return block;
    });
    gltf.buffers[0].byteLength=offset;
    const json=pad(Buffer.from(JSON.stringify(gltf)),0x20);
    const header=Buffer.alloc(20),chunk=Buffer.alloc(8);
    header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(28+json.length+offset,8);
    header.writeUInt32LE(json.length,12);header.write('JSON',16);
    chunk.writeUInt32LE(offset);chunk.write('BIN\0',4);
    const converted=Buffer.concat([header,json,chunk,...blocks]);
    writeFileSync(resolve(output,name),converted);
    console.log(name+' '+original.length+' → '+converted.length+' bytes');
  }
} finally {rmSync(workspace,{recursive:true,force:true});}
