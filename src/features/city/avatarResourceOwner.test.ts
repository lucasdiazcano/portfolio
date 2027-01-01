import test from 'node:test';
import assert from 'node:assert/strict';
import {AvatarResourceOwner} from './avatarResourceOwner';
test('newer async results survive older commits and release predecessors exactly once',()=>{
 const released:object[]=[],owner=new AvatarResourceOwner<object>(v=>released.push(v));
 const a={},b={},c={};owner.register(a);owner.register(b);
 owner.commit(a);assert.deepEqual(released,[]);
 owner.commit(b);assert.deepEqual(released,[a]);
 owner.register(c);owner.disposeAll();owner.disposeAll();assert.deepEqual(released,[a,b,c]);
});
test('superseded before first commit and departure before commit release all results',()=>{
 const released:object[]=[],owner=new AvatarResourceOwner<object>(v=>released.push(v));
 const a={},b={},c={};owner.register(a);owner.register(b);owner.commit(b);assert.deepEqual(released,[a]);
 owner.register(c);owner.disposeAll();assert.deepEqual(released,[a,b,c]);
});

import {OptionalAvatarResource} from './avatarResourceOwner';
test('missing optional portrait fails soft without suspending City',async()=>{
 const lease=new OptionalAvatarResource<{dispose():void}>();
 assert.equal(await lease.load(async()=>{throw new Error('missing local portrait');}),null);
 lease.dispose();assert.equal(lease.isActive,false);
});
test('optional portrait arriving after departure is released once',async()=>{
 let releases=0,resolve!:(v:{dispose():void})=>void;
 const lease=new OptionalAvatarResource<{dispose():void}>();
 const pending=lease.load(()=>new Promise(r=>{resolve=r;}));
 lease.dispose();resolve({dispose:()=>{releases++;}});
 assert.equal(await pending,null);lease.dispose();assert.equal(releases,1);
});
test('successfully loaded optional portrait is owned until fallback unmount',async()=>{
 let releases=0;const lease=new OptionalAvatarResource<{dispose():void}>(),resource={dispose:()=>{releases++;}};
 assert.equal(await lease.load(async()=>resource),resource);
 assert.equal(lease.isActive,true);lease.dispose();lease.dispose();assert.equal(releases,1);
});
