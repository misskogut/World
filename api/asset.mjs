import {assetById} from '../lib/assets.mjs';
export default async function handler(req,res){
 if(req.method!=='GET')return res.status(405).end();
 const a=assetById(String(req.query?.id||''));if(!a)return res.status(404).json({error:'Unknown asset'});
 try{
 let url=a.url,includes={};
 const permitted=u=>{try{const p=new URL(u);return p.protocol==='https:'&&p.hostname==='dl.polyhaven.org'}catch{return false}};
 if(a.poly){const response=await fetch('https://api.polyhaven.com/files/'+encodeURIComponent(a.poly),{headers:{'User-Agent':'WORLD000/1.0','Referer':'https://world-000.vercel.app/'},signal:AbortSignal.timeout(12000)});if(!response.ok)throw Error('Provider HTTP '+response.status);const f=await response.json();const formats=f.gltf||f.glTF||{};for(const v of Object.keys(formats).sort((x,y)=>parseInt(x)-parseInt(y))){const entry=formats[v]?.gltf||formats[v];if(permitted(entry?.url)){url=entry.url;includes=entry.include||{};break}}}
 if(!url)throw Error('No supported model');
 const norm=s=>{try{return decodeURIComponent(s).replace(/\\/g,'/').replace(/^\.\//,'')}catch{return s}};
 function resolve(uri){if(!uri||uri.startsWith('data:'))return uri;const key=norm(uri),keys=Object.keys(includes);const exact=keys.find(k=>norm(k)===key);const same=keys.filter(k=>norm(k).split('/').pop().toLowerCase()===key.split('/').pop().toLowerCase());const item=includes[exact|| (same.length===1?same[0]:'')];const dest=typeof item==='string'?item:item?.url;if(permitted(dest))return dest;if(permitted(uri))return uri;throw Error('Missing dependency: '+key.split('/').pop())}
 if(a.poly&&(req.query?.manifest==='1'||req.query?.probe==='textures')){
 const manifest=await fetch(url,{signal:AbortSignal.timeout(12000)});if(!manifest.ok)throw Error('glTF HTTP '+manifest.status);const g=await manifest.json();
 const deps=[...(g.images||[]),...(g.buffers||[])].filter(im=>im.uri&&!im.uri.startsWith('data:'));
 for(const im of deps)im.uri=resolve(im.uri);
 if(req.query?.manifest==='1'){res.setHeader('Cache-Control','public, max-age=3600, s-maxage=86400');return res.status(200).json(g)}
 const checks=await Promise.all(deps.slice(0,20).map(async im=>{const u=new URL(im.uri);try{const r=await fetch(u,{headers:{Range:'bytes=0-31'},signal:AbortSignal.timeout(10000)});await r.body?.cancel();return {file:u.pathname.split('/').pop(),status:r.status,cors:r.headers.get('access-control-allow-origin'),type:r.headers.get('content-type')}}catch{return {file:u.pathname.split('/').pop(),error:'Unavailable'}}}));
 return res.status(200).json({id:a.id,materials:g.materials?.length||0,images:g.images?.length||0,textures:g.textures?.length||0,includes:Object.keys(includes).length,dependencies:checks});
 }
 if(req.query?.probe==='1'){const r=await fetch(url,{headers:{Range:'bytes=0-31'},signal:AbortSignal.timeout(12000)});const reader=r.body?.getReader();let first=new Uint8Array();if(reader){const part=await reader.read();first=part.value||first;await reader.cancel()}const magic=String.fromCharCode(...first.slice(0,4));return res.status(200).json({id:a.id,upstream:r.status,format:magic==='glTF'?'GLB':magic.trim().startsWith('{')||url.endsWith('.gltf')?'glTF':'unknown',cors:r.headers.get('access-control-allow-origin'),url})}
 res.setHeader('Cache-Control','public, max-age=3600, s-maxage=86400');return res.status(200).json({url,provider:a.provider,license:a.license});
 }catch(e){return res.status(502).json({error:String(e.message).slice(0,120)})}
}