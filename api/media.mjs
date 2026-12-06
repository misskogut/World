import {timingSafeEqual} from 'node:crypto';
const valid=id=>typeof id==='string'&&/^img-[a-z0-9-]{6,58}$/.test(id);
const types={jpg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif'};
function format(b){if(b.length<12)return null;if(b[0]===255&&b[1]===216&&b[2]===255)return 'jpg';if(b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return 'png';if(b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP')return 'webp';if(['GIF87a','GIF89a'].includes(b.toString('ascii',0,6)))return 'gif';return null}
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');
 const a=Buffer.from(req.headers.authorization||''),b=Buffer.from('Bearer '+(process.env.WORLD_ACCESS_TOKEN||''));
 if(!process.env.WORLD_ACCESS_TOKEN||a.length!==b.length||!timingSafeEqual(a,b))return res.status(401).json({error:'Unauthorized'});
 if(!process.env.WORLD_GITHUB_TOKEN)return res.status(503).json({error:'Storage unavailable'});
 if(!['GET','POST'].includes(req.method))return res.status(405).end();
 try{
 const body=req.method==='POST'?(typeof req.body==='string'?JSON.parse(req.body):req.body):null,id=body?.id||req.query?.id;
 if(!valid(id))return res.status(400).json({error:'Invalid ID'});
 const headers={Authorization:'Bearer '+process.env.WORLD_GITHUB_TOKEN,Accept:'application/vnd.github+json','Content-Type':'application/json','X-GitHub-Api-Version':'2022-11-28'};
 const endpoint=ext=>'https://api.github.com/repos/misskogut/World_private/contents/media/'+id+'.'+ext;
 if(req.method==='GET'){const ext=req.query?.ext||'jpg';if(!Object.hasOwn(types,ext))return res.status(400).json({error:'Invalid format'});const r=await fetch(endpoint(ext),{headers:{...headers,Accept:'application/vnd.github.raw+json'},signal:AbortSignal.timeout(16000),cache:'no-store'});if(!r.ok)return res.status(r.status===404?404:502).json({error:'Image unavailable'});const bytes=Buffer.from(await r.arrayBuffer());if(format(bytes)!==ext)return res.status(502).json({error:'Invalid stored image'});res.setHeader('Content-Type',types[ext]);return res.status(200).send(bytes)}
 const raw=body?.content;if(typeof raw!=='string'||raw.length>4000000||! /^[A-Za-z0-9+/]+={0,2}$/.test(raw))return res.status(400).json({error:'Image must be at most 3 MB'});
 const bytes=Buffer.from(raw,'base64'),ext=format(bytes);if(bytes.length>3000000||!ext)return res.status(400).json({error:'Original PNG, JPEG, WebP or GIF required, up to 3 MB'});
 const r=await fetch(endpoint(ext),{method:'PUT',headers,body:JSON.stringify({message:'Archive original world image '+id,content:bytes.toString('base64'),branch:'main'}),signal:AbortSignal.timeout(20000)});
 if(!r.ok)return res.status(r.status===422?409:502).json({error:'Image storage failed'});return res.status(201).json({id,ext,mime:types[ext],bytes:bytes.length});
 }catch{return res.status(502).json({error:'Media service unavailable'})}
}
