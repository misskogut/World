import {timingSafeEqual} from 'node:crypto';
import world from './world.mjs';
const vector={type:'array',items:{type:'number'},minItems:3,maxItems:3};
const schema=(properties,required)=>({type:'object',properties,required,additionalProperties:false});
const tools=[
{name:'style_object',description:'Update validated object properties',inputSchema:schema({revision:{type:'integer'},id:{type:'string'},properties:{type:'object'}},['revision','id','properties'])},
{name:'build_batch',description:'Apply up to 100 atomic construction operations',inputSchema:schema({revision:{type:'integer'},commands:{type:'array',minItems:1,maxItems:100,items:{type:'object'}}},['revision','commands'])},
{name:'see_world',description:'Read current world snapshot and revision',inputSchema:schema({},[])},
{name:'create_object',description:'Create a persistent object',inputSchema:schema({revision:{type:'integer'},object:schema({id:{type:'string'},shape:{enum:['sphere','box','torus','icosahedron','cone','cylinder']},position:vector,scale:vector,color:{type:'string'}},['id','shape','position','scale','color'])},['revision','object'])},
{name:'move_object',description:'Move an existing object',inputSchema:schema({revision:{type:'integer'},id:{type:'string'},position:vector},['revision','id','position'])},
{name:'remove_object',description:'Remove an object',inputSchema:schema({revision:{type:'integer'},id:{type:'string'}},['revision','id'])},
{name:'move_self',description:'Move the agent avatar',inputSchema:schema({revision:{type:'integer'},position:vector},['revision','position'])},
{name:'speak',description:'Publish a message in the world',inputSchema:schema({revision:{type:'integer'},text:{type:'string'}},['revision','text'])}];
const types={style_object:'style',build_batch:'batch',create_object:'create',move_object:'move',remove_object:'remove',move_self:'agent_move',speak:'speak'};
export default async function handler(req,res){
res.setHeader('Cache-Control','no-store');
const a=Buffer.from(req.headers.authorization||''),b=Buffer.from('Bearer '+(process.env.WORLD_ACCESS_TOKEN||''));
if(!process.env.WORLD_ACCESS_TOKEN||a.length!==b.length||!timingSafeEqual(a,b))return res.status(401).end();
if(req.headers.origin&&req.headers.origin!=='https://world-000.vercel.app')return res.status(403).end();
if(req.method!=='POST')return res.status(405).end();
let q;try{q=typeof req.body==='string'?JSON.parse(req.body):req.body}catch{return res.status(400).json({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}})}
if(!q||q.jsonrpc!=='2.0'||typeof q.method!=='string')return res.status(400).json({jsonrpc:'2.0',id:null,error:{code:-32600,message:'Invalid request'}});
if(q.id===undefined)return res.status(202).end();
const reply=result=>res.status(200).json({jsonrpc:'2.0',id:q.id,result});
const error=(code,message)=>res.status(200).json({jsonrpc:'2.0',id:q.id,error:{code,message}});
if(q.method==='initialize')return reply({protocolVersion:['2025-03-26','2025-06-18','2025-11-25'].includes(q.params?.protocolVersion)?q.params.protocolVersion:'2025-06-18',capabilities:{tools:{}},serverInfo:{name:'world-000',version:'0.1.0'}});
if(q.method==='ping')return reply({});
if(q.method==='tools/list')return reply({tools});
if(q.method!=='tools/call')return error(-32601,'Method not found');
const name=q.params?.name,args=q.params?.arguments||{};
if(!tools.some(t=>t.name===name))return error(-32602,'Unknown tool');
let status=200;
await world({headers:req.headers,method:name==='see_world'?'GET':'POST',body:{...args,type:types[name]}},{setHeader(){},status(n){status=n;return this},json(data){return reply({content:[{type:'text',text:JSON.stringify(data)}],isError:status>=400})},end(){return error(-32603,'World request failed')}});
}
