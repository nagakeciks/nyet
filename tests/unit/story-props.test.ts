import { expect,it } from 'vitest';
import { Bone,Group,Mesh,Vector3 } from 'three';
import { StoryGrip } from '../../src/story-props';

it('uses independent grip sockets on the animated right hands with shared geometry',()=>{
  const create=(name:string)=>{
    const root=new Group(),hand=new Bone(),left=new Bone();
    hand.name=name;left.name='mixamorigLeftHand';
    root.add(hand,left);
    root.scale.setScalar(2.2);
    const grip=new StoryGrip(root);
    grip.show('banana');
    const socket=root.getObjectByName('RightHandStoryGrip')!;
    return {root,hand,left,grip,socket};
  };
  const first=create('mixamorig:RightHand'),second=create('mixamorigRightHand');
  expect(first.socket.parent).toBe(first.hand);
  expect(second.socket.parent).toBe(second.hand);
  expect(first.left.children).toEqual([]);
  const firstBanana=first.socket.children[0],secondBanana=second.socket.children[0];
  expect(firstBanana).not.toBe(secondBanana);
  expect((firstBanana.children[0] as Mesh).geometry).toBe((secondBanana.children[0] as Mesh).geometry);
  first.hand.position.set(1,2,3);first.hand.rotation.y=.7;
  const expected=first.hand.localToWorld(first.socket.position.clone());
  expect(firstBanana.getWorldPosition(new Vector3()).distanceTo(expected)).toBeLessThan(1e-9);
  first.grip.show('peel');
  expect(first.grip.held).toBe('peel');
  expect(second.grip.held).toBe('banana');
  first.grip.show();
  expect(first.socket.children).toHaveLength(0);
});
