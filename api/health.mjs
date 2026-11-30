export default async function handler(req,res){
res.setHeader('Cache-Control','no-store');
if(req.method!=='GET')return res.status(405).end();
const fail=reason=>res.status(503).json({ready:false,reason});
if(!process.env.WORLD_ACCESS_TOKEN?.trim())return fail('access_not_configured');
if(!process.env.WORLD_GITHUB_TOKEN?.trim())return fail('storage_not_configured');
try{const r=await fetch('https://api.github.com/repos/misskogut/World_private/contents/state/world.json',{headers:{Authorization:'Bearer '+process.env.WORLD_GITHUB_TOKEN.trim(),Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},cache:'no-store',signal:AbortSignal.timeout(8000)});if(!r.ok)return fail('storage_http_'+r.status);const f=await r.json();const s=JSON.parse(Buffer.from(f.content,'base64').toString('utf8'));if(!Number.isInteger(s.revision)||!Array.isArray(s.objects)||!Array.isArray(s.messages)||!Array.isArray(s.agent?.position))return fail('invalid_state');return res.status(200).json({ready:true});}catch{return fail('storage_read_failed')}
}
