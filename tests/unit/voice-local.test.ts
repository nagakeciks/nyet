import { describe, expect, it, vi } from 'vitest';
import { BrowserSpeechProvider } from '../../src/voice/browser';
import { speechSamples } from '../../src/voice/audio';
import { packBytes, weights } from '../../src/voice/assets';
import { SpokenMotion, voiceCommand, voiceDurations } from '../../src/voice';

describe('local bilingual voice',()=>{
  it('accepts complete commands and rejects unrelated words and numbers',()=>{
    expect(voiceCommand('  Nyet, jalan ke kanan! ')).toBe('right');
    expect(voiceCommand('Move backward.')).toBe('back');
    expect(voiceCommand('Jalan kekiri.')).toBe('left');
    expect(voiceCommand('Jalan kekiri dan kanan.')).toBeNull();
    expect(voiceCommand('Nyet, jump!')).toBe('jump');
    expect(voiceCommand('Go left 100')).toBeNull();
    expect(voiceCommand('Do not go left')).toBeNull();
  });
  it('keeps travel duration configurable and caps keep going at five seconds',()=>{
    const movement=new SpokenMotion({...voiceDurations,forward:1100,right:650,keep:9000});
    movement.start('right',1);
    expect(movement.sample(650)).not.toBeNull();
    expect(movement.sample(651)).toBeNull();
    movement.start('keep',1000);
    expect(movement.sample(5999)).not.toBeNull();
    expect(movement.sample(6000)).toBeNull();
  });
  it('rejects silence and sustained background noise, and resamples a speech-like interval',()=>{
    const audio=new Float32Array(48000*3);
    expect(speechSamples(audio,48000)).toBeNull();
    for(let i=0;i<audio.length;i++) audio[i]=.014*(i%2===0?-1:1);
    expect(speechSamples(audio,48000)).toBeNull();
    for(let i=24000;i<66000;i++) audio[i]+=.09*Math.sin(i*.037)*(1+.32*Math.sin(i*.001));
    const usable=speechSamples(audio,48000);
    expect(usable).toBeInstanceOf(Float32Array);
    expect(usable!.length).toBeGreaterThan(12000);
    expect(usable!.length).toBeLessThan(22000);
  });
  it('keeps the pinned downloads separate from the Cloudflare asset limit',()=>{
    expect(packBytes).toBe(57902953);
    expect(weights.find(asset=>asset.name.includes('decoder'))!.bytes).toBeGreaterThan(25*1024*1024);
  });
});

describe('native local provider availability',()=>{
  it('distinguishes a downloadable pack from a ready pack without installing or listening',async()=>{
    const available=vi.fn(async({langs}:{langs:string[]})=>langs[0]==='en-US'?'downloadable':'available');
    const install=vi.fn(async()=>true);
    const start=vi.fn();
    class Local {
      static available=available;
      static install=install;
      processLocally=false;
      lang='';
      continuous=false;
      interimResults=false;
      onresult=null;
      onerror=null;
      onend=null;
      start=start;
      abort=vi.fn();
    }
    const provider=new BrowserSpeechProvider(()=>Local);
    expect(await provider.availability('en-US')).toBe('downloadable');
    expect(await provider.availability('ms-MY')).toBe('ready');
    expect(available).toHaveBeenCalledWith({langs:['en-US'],processLocally:true});
    expect(install).not.toHaveBeenCalled();
    expect(start).not.toHaveBeenCalled();
    await provider.install('en-US');
    expect(install).toHaveBeenCalledWith({langs:['en-US'],processLocally:true});
  });
});
