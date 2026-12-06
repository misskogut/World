import {assetById} from '../lib/assets.mjs';
export default async function handler(req,res){
 if(req.method!=='GET')return res.status(405).end();
 const a=assetById(String(req.query?.id||''));if(!a)return res.status(404).json({error:'Unknown asset'});
 try{let url=a.url;if(a.poly){const response=await fetch('https://api.polyhaven.com/files/'+encodeURIComponent(a.poly),{headers:{'User-Agent':'WORLD000/1.0','Referer':'https://world-000.vercel.app/'},signal:AbortSignal.timeout(12000)});if(!response.ok)throw Error('Provider HTTP '+response.status);const f=await response.json();const formats=f.gltf||f.glTF||{};for(const v of Object.keys(formats).sort((x,y)=>parseInt(x)-parseInt(y))){const u=formats[v]?.gltf?.url||formats[v]?.url;if(typeof u==='string'&&u.startsWith('https://dl.polyhaven.org/')){url=u;break}}}
 if(!url)throw Error('No supported model');
 if(req.query?.probe==='textures'&&a.poly){
 const manifest=await fetch(url,{signal:AbortSignal.timeout(12000)});if(!manifest.ok)throw Error('glTF HTTP '+manifest.status);const g=await manifest.json();const images=Array.isArray(g.images)?g.images:[];
 const deps=await Promise.all(images.slice(0,16).map(async im=>{if(!im.uri||im.uri.startsWith('data:'))return {embedded:true};const u=new URL(im.uri,url);if(u.protocol!=='https:'||u.hostname!=='dl.polyhaven.org')return {error:'Unsupported origin'};try{const r=await fetch(u,{headers:{Range:'bytes=0-31'},signal:AbortSignal.timeout(10000)});await r.body?.cancel();return {file:u.pathname.split('/').pop(),status:r.status,cors:r.headers.get('access-control-allow-origin'),type:r.headers.get('content-type')}}catch{return {file:u.pathname.split('/').pop(),error:'Unavailable'}}}));
 return res.status(200).json({id:a.id,materials:g.materials?.length||0,images:images.length,textures:g.textures?.length||0,dependencies:deps});
 }
 if(req.query?.probe==='1'){const r=await fetch(url,{headers:{Range:'bytes=0-31'},signal:AbortSignal.timeout(12000)});const reader=r.body?.getReader();let first=new Uint8Array();if(reader){const part=await reader.read();first=part.value||first;await reader.cancel()}const magic=String.fromCharCode(...first.slice(0,4));return res.status(200).json({id:a.id,upstream:r.status,format:magic==='glTF'?'GLB':magic.trim().startsWith('{')||url.endsWith('.gltf')?'glTF':'unknown',cors:r.headers.get('access-control-allow-origin'),url})}
 res.setHeader('Cache-Control','public, max-age=3600, s-maxage=86400');return res.status(200).json({url,provider:a.provider,license:a.license});
 }catch(e){return res.status(502).json({error:String(e.message).slice(0,120)})}
}