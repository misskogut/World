import test from 'node:test';import assert from 'node:assert/strict';import {initialWorld,applyCommand} from '../lib/world.mjs';
const object={id:'test',shape:'sphere',position:[0,1,0],scale:[1,1,1],color:'#abcdef'};
test('create and move without mutating original',()=>{const a=initialWorld();const b=applyCommand(a,{type:'create',revision:0,object});assert.equal(a.objects.length,0);assert.equal(b.revision,1);const c=applyCommand(b,{type:'move',revision:1,id:'test',position:[1,2,3]});assert.deepEqual(c.objects[0].position,[1,2,3]);assert.deepEqual(b.objects[0].position,[0,1,0])});
test('reject stale revision',()=>assert.throws(()=>applyCommand(initialWorld(),{type:'speak',revision:1,text:'hi'})));
test('reject invalid object',()=>assert.throws(()=>applyCommand(initialWorld(),{type:'create',revision:0,object:{...object,scale:[0,1,1]}})));
test('agent and messages',()=>{let s=applyCommand(initialWorld(),{type:'agent_move',revision:0,position:[1,2,3]});s=applyCommand(s,{type:'speak',revision:1,text:'hello'});assert.equal(s.messages[0].text,'hello');assert.deepEqual(s.agent.position,[1,2,3])});
