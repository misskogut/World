import test from 'node:test';import assert from 'node:assert/strict';import {initialWorld,applyCommand} from '../lib/world.mjs';
const object={id:'test',shape:'sphere',position:[0,1,0],scale:[1,1,1],color:'#abcdef'};
test('create and move without mutating original',()=>{const a=initialWorld();const b=applyCommand(a,{type:'create',revision:0,object});assert.equal(a.objects.length,0);assert.equal(b.revision,1);const c=applyCommand(b,{type:'move',revision:1,id:'test',position:[1,2,3]});assert.deepEqual(c.objects[0].position,[1,2,3]);assert.deepEqual(b.objects[0].position,[0,1,0])});
test('reject stale revision',()=>assert.throws(()=>applyCommand(initialWorld(),{type:'speak',revision:1,text:'hi'})));
test('reject invalid object',()=>assert.throws(()=>applyCommand(initialWorld(),{type:'create',revision:0,object:{...object,scale:[0,1,1]}})));
test('agent and messages',()=>{let s=applyCommand(initialWorld(),{type:'agent_move',revision:0,position:[1,2,3]});s=applyCommand(s,{type:'speak',revision:1,text:'hello'});assert.equal(s.messages[0].text,'hello');assert.deepEqual(s.agent.position,[1,2,3])});

test('player inbox and agent reply preserve roles and coordinates',()=>{const a=initialWorld();const b=applyCommand(a,{type:'player_speak',revision:0,text:'hello',position:[2,1.7,4]});const c=applyCommand(b,{type:'speak',revision:1,text:'reply'});assert.deepEqual(c.messages.map(m=>m.role),['player','agent']);assert.deepEqual(c.player.position,[2,1.7,4]);assert.equal(c.revision,2);assert.equal(a.messages.length,0)});
test('reject invalid player coordinates and empty messages',()=>{for(const cmd of [{text:'hi',position:[Infinity,0,0]},{text:' ',position:[0,0,0]}])assert.throws(()=>applyCommand(initialWorld(),{type:'player_speak',revision:0,...cmd}))});
