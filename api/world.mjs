import {timingSafeEqual} from 'node:crypto';
import {applyCommand} from '../lib/world.mjs';
const endpoint='https://api.github.com/repos/misskogut/World_private/contents/state/world.json';
function authorized(req){const a=Buffer.from(req.headers.authorization||''),b=Buffer.from('Bearer '+(process.env.WORLD_ACCESS_TOKEN||''));return !!process.env.WORLD_ACCESS_TOKEN&&a.length===b.length&&timingSafeEqual(a,b)}
async function github(method='GET',body){return fetch(endpoint,{method,headers:{Authorization:'Bearer '+process.env.WORLD_GITHUB_TOKEN,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,cache:'no-store',signal:AbortSignal.timeout(8000)})}
export default async function handler(req,res){
res.setHeader('Cache-Control','no-store');
if(!authorized(req))return res.status(401).json({error:'Unauthorized'});
if(!process.env.WORLD_GITHUB_TOKEN)return res.status(503).json({error:'Storage not configured'});
if(!['GET','POST'].includes(req.method))return res.status(405).end();
try{const r=await github();if(!r.ok)return res.status(502).json({error:'Storage unavailable'});const f=await r.json();const state=JSON.parse(Buffer.from(f.content,'base64').toString('utf8'));
if(req.method==='GET')return res.status(200).json(state);
let next;try{next=applyCommand(state,typeof req.body==='string'?JSON.parse(req.body):req.body)}catch(e){return res.status(e.message==='Revision conflict'?409:400).json({error:e.message})}
const w=await github('PUT',{message:'World revision '+next.revision,content:Buffer.from(JSON.stringify(next)).toString('base64'),sha:f.sha,branch:'main'});
if(w.status===409||w.status===422)return res.status(409).json({error:'Concurrent update; reload state'});
if(!w.ok)return res.status(502).json({error:'Storage write failed'});return res.status(200).json(next);
}catch{return res.status(502).json({error:'World service unavailable'})}
}
