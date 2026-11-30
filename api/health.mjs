export default async function handler(req,res){
res.setHeader('Cache-Control','no-store');
if(req.method!=='GET')return res.status(405).end();
if(!process.env.WORLD_ACCESS_TOKEN||!process.env.WORLD_GITHUB_TOKEN)return res.status(503).json({ready:false});
try{const r=await fetch('https://api.github.com/repos/misskogut/World_private/contents/state/world.json',{headers:{Authorization:'Bearer '+process.env.WORLD_GITHUB_TOKEN,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},cache:'no-store'});return res.status(r.ok?200:503).json({ready:r.ok});}catch{return res.status(503).json({ready:false})}
}
