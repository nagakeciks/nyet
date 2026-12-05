import { describe,expect,it } from 'vitest';
import { beachZones,coconuts,legacyBeachItems } from '../../src/beach';
import { newProgress,legacyBeachKey,progressKey,SaveSystem } from '../../src/persistence';

const legacy=[...legacyBeachItems.keys()];
function migrate(ids:string[],complete=false) {
  const position={x:-43,z:-30};
  const snapshot=JSON.stringify({version:2,lastWorld:'beach',completed:{jungle:true,beach:complete},worlds:{beach:{
    ...newProgress('beach'),collected:ids,checkpoint:'cove',visited:['arrival','cove'],position,
    storyComplete:complete,victory:complete
  }}});
  const data=new Map([[progressKey,snapshot]]);
  const store={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);},removeItem:(k:string)=>{data.delete(k);}};
  return {data,save:new SaveSystem(store,()=>true),snapshot,position};
}
describe('Sunny Beach coconut migration',()=>{
  it('translates the original 60 locations exactly once',()=>{
    expect(legacy).toHaveLength(60);
    expect(new Set(coconuts.map(i=>i.id)).size).toBe(60);
    expect(beachZones.map(z=>coconuts.filter(i=>i.zone===z.id).length)).toEqual([10,15,10,15,10]);
    const {data,save,snapshot,position}=migrate([...legacy.slice(0,25),coconuts[0].id,'shell-unknown-1']);
    expect(save.last()).toBe('beach');
    expect(save.read('beach')).toMatchObject({checkpoint:'cove',position,visited:['arrival','cove'],collected:coconuts.slice(0,25).map(i=>i.id)});
    expect(data.get(legacyBeachKey)).toBe(snapshot);
    const normalized=data.get(progressKey);
    save.read('beach');
    expect(data.get(progressKey)).toBe(normalized);
    expect(data.get(legacyBeachKey)).toBe(snapshot);
    expect(save.available('beach')).toBe(true);
  });
  it('retains completion and the full coconut achievement',()=>{
    const {save}=migrate(legacy,true);
    expect(save.read('beach')).toMatchObject({victory:true,storyComplete:true,collected:coconuts.map(i=>i.id)});
    expect(save.completed('beach')).toBe(true);
  });
});
