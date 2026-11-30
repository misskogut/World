import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/world.mjs';
import {initialWorld} from '../lib/world.mjs';
test('authenticated API read, write, stale revision and storage conflict',async()=>{
 const original=globalThis.fetch;
 const oldA=process.env.WORLD_ACCESS_TOKEN,oldG=process.env.WORLD_GITHUB_TOKEN;
 process.env.WORLD_ACCESS_TOKEN='fixture-access';process.env.WORLD_GITHUB_TOKEN='fixture-storage';
 let state=initialWorld(),sha='a',writes=0,conflict=false;
 globalThis.fetch=async(url,opts)=>{
 assert.equal(opts.headers.Authorization,'Bearer fixture-storage');
 assert.match(url,/World_private\/contents\/state\/world.json$/);
 if(opts.method==='GET')return Response.json({sha,content:Buffer.from(JSON.stringify(state)).toString('base64')});
 const body=JSON.parse(opts.body);assert.equal(body.sha,sha);
 if(conflict)return new Response(null,{status:409});
 state=JSON.parse(Buffer.from(body.content,'base64').toString());sha='b';writes++;return Response.json({});
 };
 async function request(method,body,auth=true){
 let status,data;const res={setHeader(){},status(n){status=n;return this},json(v){data=v;return this},end(){return this}};
 await handler({method,body,headers:auth?{authorization:'Bearer fixture-access'}:{}},res);return {status,data};
 }
 try{
 assert.equal((await request('GET',null,false)).status,401);
 assert.equal((await request('GET')).data.revision,0);
 const sent=await request('POST',{type:'player_speak',revision:0,text:'fixture',position:[1,2,3]});
 assert.equal(sent.status,200);assert.equal(sent.data.revision,1);assert.equal(writes,1);
 assert.equal((await request('GET')).data.messages[0].text,'fixture');
 assert.equal((await request('POST',{type:'speak',revision:0,text:'stale'})).status,409);
 conflict=true;assert.equal((await request('POST',{type:'speak',revision:1,text:'conflict'})).status,409);assert.equal(writes,1);
 }finally{globalThis.fetch=original;for(const [k,v] of [['WORLD_ACCESS_TOKEN',oldA],['WORLD_GITHUB_TOKEN',oldG]])if(v===undefined)delete process.env[k];else process.env[k]=v;}
});
