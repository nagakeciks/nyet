import { expect,it } from 'vitest';
import { adventures, worldIds } from '../../src/adventures';
import { newProgress, progressKey, SaveSystem } from '../../src/persistence';

const storage=()=>{
  const saved=new Map<string,string>();
  return {getItem:(key:string)=>saved.get(key)??null,setItem:(key:string,value:string)=>{saved.set(key,value);},
    removeItem:(key:string)=>{saved.delete(key);}};
};

it('makes released worlds playable with empty progress and does not gate coming-soon content on achievements',()=>{
  const save=new SaveSystem(storage(),()=>true);
  for(const id of worldIds) {
    expect(save.available(id)).toBe(true);
    expect(save.completed(id)).toBe(false);
    expect(save.read(id)).toBeNull();
  }
  const prior=adventures.island.releaseStatus;
  adventures.island.releaseStatus='coming-soon';
  try {
    expect(save.available('island')).toBe(false);
    save.enter('island');
    expect(save.last()).toBe('jungle');
  } finally {adventures.island.releaseStatus=prior;}
});

it('merges same-run pickups across saves and prevents an older tab from restoring a reset run',()=>{
  const store=storage(),first=new SaveSystem(store,()=>true),second=new SaveSystem(store,()=>true);
  const jungle=first.enter('jungle'),alsoJungle=second.read('jungle')!;
  jungle.collected.push('home-1');
  expect(first.write(jungle,'jungle')).toBe(true);
  alsoJungle.collected.push('home-2');
  expect(second.write(alsoJungle,'jungle')).toBe(true);
  expect(first.read('jungle')?.collected).toEqual(['home-1','home-2']);
  const beach=first.enter('beach');
  beach.collected.push(adventures.beach.items[0].id);
  expect(first.write(beach,'beach')).toBe(true);
  expect(first.clear('jungle')).toBe(true);
  expect(second.write(alsoJungle,'jungle')).toBe(false);
  expect(first.read('jungle')).toBeNull();
  const fresh=first.enter('jungle');
  expect(fresh.run).toBeTruthy();
  expect(fresh.lastPlayedAt).toBeGreaterThan(0);
  expect(fresh.collected).toEqual([]);
  expect(first.read('beach')?.collected).toEqual(beach.collected);
});

it('retains the most recently played world and awards only the completed world',()=>{
  const store=storage(),save=new SaveSystem(store,()=>true);
  const island={...newProgress('island'),collected:adventures.island.items.map(item=>item.id),victory:true,storyComplete:true};
  store.setItem(progressKey,JSON.stringify({version:2,lastWorld:'island',worlds:{island},completed:{}}));
  expect(save.last()).toBe('island');
  expect(save.completed('island')).toBe(true);
  expect(save.completed('beach')).toBe(false);
  expect(save.clear('island')).toBe(true);
  expect(save.completed('island')).toBe(true);
  expect(save.read('island')).toBeNull();
});
