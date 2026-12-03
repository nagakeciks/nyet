import { writeFile, mkdir } from 'node:fs/promises';
import { deflateSync } from 'node:zlib';

function crc(bytes) {
  let value=0xffffffff;
  for(const byte of bytes) {
    value^=byte;
    for(let bit=0;bit<8;bit++) value=(value>>>1)^((value&1)?0xedb88320:0);
  }
  return (value^0xffffffff)>>>0;
}
function chunk(name,bytes) {
  const payload=Buffer.concat([Buffer.from(name),bytes]);
  const header=Buffer.alloc(4);header.writeUInt32BE(bytes.length);
  const footer=Buffer.alloc(4);footer.writeUInt32BE(crc(payload));
  return Buffer.concat([header,payload,footer]);
}
function colour(x,y) {
  const dx=x-.49,dy=y-.48;
  const dist=Math.hypot(dx,dy);
  if (Math.hypot((x-.74)/.033,(y-.35)/.024)<1) return [129,81,38];
  const banana=Math.hypot(x-.48,(y-.349)*1.23);
  if(banana<.278 && banana>.168 && y>.365 && x>.198 && x<.762) {
    if (banana>.261) return [230,165,54];
    if (banana<.19) return [255,236,147];
    return [255,209,91];
  }
  if(Math.hypot((x-.218)/.029,(y-.377)/.024)<1) return [129,81,38];
  if(dist>.34&&dist<.355) return [128,163,97];
  if(dist<.351) return [62,111,74];
  return [35,71,51];
}

await mkdir('public/assets/icons',{recursive:true});
for(const size of [192,512]) {
  const stride=size*3+1;
  const raw=Buffer.alloc(stride*size);
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const colors=[.23,.77].flatMap(oy=>[.23,.77].map(ox=>colour((x+ox)/size,(y+oy)/size)));
    for(let c=0;c<3;c++) raw[y*stride+1+x*3+c]=Math.round(colors.reduce((sum,color)=>sum+color[c],0)/4);
  }
  const hdr=Buffer.alloc(13);
  hdr.writeUInt32BE(size);hdr.writeUInt32BE(size,4);hdr[8]=8;hdr[9]=2;
  await writeFile('public/assets/icons/icon-'+size+'.png',Buffer.concat([
    Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',hdr),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))
  ]));
}
