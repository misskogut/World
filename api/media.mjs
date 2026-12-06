import {timingSafeEqual} from 'node:crypto';
const valid=id=>typeof id==='string'&&/^img-[a-z0-9-]{6,58}$/.test(id);
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');
 const a=Buffer.from(req.headers.authorization||''),b=Buffer.from('Bearer '+(process.env.WORLD_ACCESS_TOKEN||''));
 if(!process.env.WORLD_ACCESS_TOKEN||a.length!==b.length||!timingSafeEqual(a,b))return res.status(401).json({error:'Unauthorized'});
 if(!process.env.WORLD_GITHUB_TOKEN)return res.status(503).json({error:'Storage unavailable'});
 if(!['GET','POST'].includes(req.method))return res.status(405).end();
 try{
 const body=req.method==='POST'?(typeof req.body==='string'?JSON.parse(req.body):req.body):null,id=body?.id||req.query?.id;
 if(!valid(id))return res.status(400).json({error:'Invalid ID'});
 const endpoint='https://api.github.com/repos/misskogut/World_private/contents/media/'+id+'.jpg',headers={Authorization:'Bearer '+process.env.WORLD_GITHUB_TOKEN,Accept:'application/vnd.github+json','Content-Type':'application/json','X-GitHub-Api-Version':'2022-11-28'};
 if(req.method==='GET'){const r=await fetch(endpoint,{headers,signal:AbortSignal.timeout(12000),cache:'no-store'});if(!r.ok)return res.status(r.status===404?404:502).json({error:'Image unavailable'});const f=await r.json(),bytes=Buffer.from(f.content||'','base64');if(!bytes.length)return res.status(502).end();res.setHeader('Content-Type','image/jpeg');return res.status(200).send(bytes)}
 const raw=body?.content;if(typeof raw!=='string'||raw.length>800000||! /^[A-Za-z0-9+/]+={0,2}$/.test(raw))return res.status(400).json({error:'Invalid image'});
 const bytes=Buffer.from(raw,'base64');if(bytes.length>600000||bytes.length<4||bytes[0]!==255||bytes[1]!==216||bytes[bytes.length-2]!==255||bytes[bytes.length-1]!==217)return res.status(400).json({error:'JPEG required'});
 const r=await fetch(endpoint,{method:'PUT',headers,body:JSON.stringify({message:'Add private world image '+id,content:bytes.toString('base64'),branch:'main'}),signal:AbortSignal.timeout(15000)});
 if(!r.ok)return res.status(r.status===422?409:502).json({error:'Image storage failed'});return res.status(201).json({id});
 }catch{return res.status(502).json({error:'Media service unavailable'})}
}
