import {createSpace} from './spaces.mjs';
import {assetById} from './assets.mjs';
const shapes=new Set(['sphere','box','torus','icosahedron','cone','cylinder']);
const vector=v=>Array.isArray(v)&&v.length===3&&v.every(n=>typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<=1000);
const idok=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(v);
export function initialWorld(){return {revision:0,objects:[],agent:{position:[0,2.1,0]},messages:[]}}
export function applyCommand(state,cmd){
 if(!cmd||typeof cmd!=='object'||cmd.revision!==state.revision)throw Error('Revision conflict');
 const s=structuredClone(state);
 switch(cmd.type){
 case 'create':{
 const o=cmd.object;
 if(!o||!idok(o.id)||!shapes.has(o.shape)||!vector(o.position)||!vector(o.scale)||o.scale.some(n=>n<=0||n>50)||!/^#[0-9a-f]{6}$/i.test(o.color)||s.objects.some(x=>x.id===o.id)||s.objects.length>=1200)throw Error('Invalid object');
 s.objects.push({id:o.id,shape:o.shape,position:o.position,scale:o.scale,color:o.color});break;}
 case 'batch':{if(!Array.isArray(cmd.commands)||!cmd.commands.length||cmd.commands.length>100||cmd.commands.some(x=>!x||!['create','move','style','remove'].includes(x.type)))throw Error('Invalid batch');let next=s;for(const sub of cmd.commands)next=applyCommand(next,{...sub,revision:next.revision});next.revision=state.revision+1;return next;}
 case 'style':{const o=s.objects.find(x=>x.id===cmd.id);if(!o)throw Error('Unknown object');const p=cmd.properties;if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).some(k=>!['color','scale','rotation','spin','solid','reaction','link'].includes(k)))throw Error('Invalid properties');if('color'in p&&!/^#[0-9a-f]{6}$/i.test(p.color))throw Error('Invalid color');if('scale'in p&&(!vector(p.scale)||p.scale.some(n=>n<=0||n>50)))throw Error('Invalid scale');if('rotation'in p&&!vector(p.rotation))throw Error('Invalid rotation');if('spin'in p&&(!vector(p.spin)||p.spin.some(n=>Math.abs(n)>10)))throw Error('Invalid spin');if('solid'in p&&typeof p.solid!=='boolean')throw Error('Invalid solid flag');if('reaction'in p&&p.reaction!==null){const q=p.reaction;if(!q||typeof q!=='object'||!['near','interact'].includes(q.trigger)||!['pulse','glow'].includes(q.effect)||typeof q.radius!=='number'||!Number.isFinite(q.radius)||q.radius<.5||q.radius>10||Object.keys(q).some(k=>!['trigger','effect','radius'].includes(k)))throw Error('Invalid reaction');}if('link'in p&&p.link!==null){const l=p.link;if(!l||!idok(l.target)||l.target===o.id||!s.objects.some(x=>x.id===l.target)||!['pulse','glow'].includes(l.effect)||typeof l.duration!=='number'||!Number.isFinite(l.duration)||l.duration<.2||l.duration>30||Object.keys(l).some(k=>!['target','effect','duration'].includes(k)))throw Error('Invalid link');}Object.assign(o,p);break;}
 case 'move':{const o=s.objects.find(x=>x.id===cmd.id);if(!o||!vector(cmd.position))throw Error('Invalid move');o.position=cmd.position;break;}
 case 'remove':{const i=s.objects.findIndex(x=>x.id===cmd.id);if(i<0)throw Error('Unknown object');s.objects.splice(i,1);for(const o of s.objects)if(o.link?.target===cmd.id)delete o.link;break;}
 case 'create_space':{
 createSpace(s,{key:cmd.key,name:cmd.name,description:cmd.description,kind:cmd.kind,recordIds:cmd.recordIds||[]});break;}
 case 'building_update':{
 const o=s.objects.find(x=>x.id===cmd.id);
 if(!o||!(/^mp-(setka|body|retail|future)-lintel$/.test(o.id)||(/^mp-(restaurant|space[a-z0-9]{1,24})-lintel$/.test(o.id)&&o.spaceType)))throw Error('Unknown building');
 if(!('name'in cmd)&&!('style'in cmd))throw Error('No changes');
 if('name'in cmd){if(typeof cmd.name!=='string'||!cmd.name.trim()||cmd.name.trim().length>64||/[\x00-\x1f]/.test(cmd.name))throw Error('Invalid building name');o.label=cmd.name.trim();}
 if('style'in cmd){if(!['glass','wood','stone','sci-fi','brick','gallery','bistro'].includes(cmd.style))throw Error('Invalid building style');o.buildingStyle=cmd.style;}
 break;}
 case 'appearance':{
 const o=s.objects.find(x=>x.id===cmd.id);
 if(!o||!o.assetType)throw Error('Object has no model category');
 const a=cmd.assetId===null?null:assetById(cmd.assetId);
 if(cmd.assetId!==null&&(!a||a.type!==o.assetType))throw Error('Wrong asset category');
 o.assetId=a?a.id:null;break;}

 case 'object_clear':
 case 'object_delete':{
 const o=s.objects.find(x=>x.id===cmd.id);
 if(!o||o.buildingId||o.portal||o.assetType==='facade'||o.interactive===false||/(?:^|[-_])(?:floor|wall|ceiling|roof|canopy|lintel|back|left|right|facade-?1|path|walkway|crossroad|plaza|foundation)(?:$|[-_])/.test(o.id)&&!o.assetType&&!o.artwork)throw Error('Not a removable content object');
 if(!o.recordId&&!o.assetType&&!o.artwork&&!o.interactive&&!o.memory&&!o.label)throw Error('Not a content object');
 const rid=o.recordId;
 if(cmd.type==='object_clear'){
 delete o.recordId;delete o.memory;delete o.imageId;o.interactive=true;
 if(o.artwork)o.label='Свободная картина';else if(o.assetType)o.label=assetById(o.assetId)?.title||'Свободный предмет';else o.label='Свободный предмет';
 }else{
 const parts=(o.visualHide||[]).filter(id=>!s.objects.some(x=>x.id!==o.id&&x.visualHide?.includes(id))&&!s.objects.find(x=>x.id===id)?.recordId);
 const removed=new Set([o.id,...parts]);s.objects=s.objects.filter(x=>!removed.has(x.id));
 for(const x of s.objects){if(removed.has(x.link?.target))delete x.link;if(removed.has(x.supportId)){delete x.supportId;x.visualBase=0;x.position[1]=.26+x.scale[1]/2;}}
 }
 if(rid){
 for(const b of s.objects){if(!b.recordIds?.includes(rid))continue;const key=b.id.replace(/-lintel$/,'');if(!s.objects.some(x=>x.recordId===rid&&(x.buildingRef===b.id||x.id.startsWith(key+'-')||x.id.startsWith(key.replace(/^mp-/,'mp2-')+'-')||x.id.startsWith(key.replace(/^mp-/,'decor-')+'-'))))b.recordIds=b.recordIds.filter(x=>x!==rid)}
 if(!s.objects.some(x=>x.recordId===rid||x.recordIds?.includes(rid))&&s.knowledge?.records?.[rid]){s.knowledge.trash??=[];s.knowledge.trash.push({record:s.knowledge.records[rid],at:new Date().toISOString(),objectId:o.id,action:cmd.type});delete s.knowledge.records[rid];}
 }break;}
 case 'restore_record':{
 const trash=s.knowledge?.trash;if(!Array.isArray(trash)||!idok(cmd.id))throw Error('Unknown record');
 const i=trash.findIndex(x=>x.record.id===cmd.id);if(i<0||Object.hasOwn(s.knowledge.records,cmd.id))throw Error('Unknown or existing record');
 s.knowledge.records[cmd.id]=trash[i].record;trash.splice(i,1);break;}
 case 'object_content':{
 const o=s.objects.find(x=>x.id===cmd.id);
 if(!o||o.buildingId||/^(mp-.*-(floor|back|left|right|facade-?1|lintel|canopy|path|roof|front-left|front-right))$/.test(o.id)||o.assetType==='facade')throw Error('Not a content object');
 if(typeof cmd.title!=='string'||!cmd.title.trim()||cmd.title.length>120||typeof cmd.body!=='string'||cmd.body.length>16000)throw Error('Invalid content');
 s.knowledge??={schema:1,records:{}};const records=s.knowledge.records;const rid=o.recordId||('obj-'+o.id+'-'+(s.revision+1).toString(36)).slice(0,64);
 if(!o.recordId&&Object.hasOwn(records,rid))throw Error('Record already exists');
 const r=records[rid]||{id:rid,category:'Предметы мира',sections:[],links:[],related:[],notes:[],provenance:'Содержимое добавлено пользователем в WORLD 000.'};
 r.title=cmd.title.trim();r.summary=cmd.body.trim().slice(0,240);r.sections=[...(r.sections||[]).filter(x=>x.title!=='Содержимое предмета'),{title:'Содержимое предмета',body:cmd.body.trim()}];r.updated=new Date().toISOString().slice(0,10);records[rid]=r;o.recordId=rid;break;}
 case 'memory_image':{
 const r=s.knowledge?.records?.[cmd.id];
 if(!r||!idok(cmd.imageId)||!/^img-[a-z0-9-]+$/.test(cmd.imageId)||typeof cmd.caption!=='string'||cmd.caption.length>160)throw Error('Invalid image');
 const formats={jpg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif'},ext=cmd.ext||'jpg';if(!Object.hasOwn(formats,ext))throw Error('Invalid image format');
 r.images??=[];if(!r.images.some(x=>x.id===cmd.imageId)){if(r.images.length>=30)throw Error('Image limit');r.images.push({id:cmd.imageId,caption:cmd.caption.trim(),mime:formats[ext],ext,source:'original-file'});}if(!r.coverImageId)r.coverImageId=cmd.imageId;delete r.illustration;r.updated=new Date().toISOString().slice(0,10);break;}
 case 'memory_cover':{
 const r=s.knowledge?.records?.[cmd.id];if(!r||!r.images?.some(x=>x.id===cmd.imageId))throw Error('Unknown image');
 r.coverImageId=cmd.imageId;delete r.illustration;break;}
 case 'hang_image':{
 const r=s.knowledge?.records?.[cmd.id],b=s.objects.find(x=>x.id===cmd.buildingId);
 if(!r||!b||!/^mp-[a-z0-9]+-lintel$/.test(b.id)||!idok(cmd.imageId)||!r.images?.some(x=>x.id===cmd.imageId)||!idok(cmd.objectId)||s.objects.some(x=>x.id===cmd.objectId)||s.objects.length>=1200)throw Error('Invalid picture');
 const prefix=b.id.slice(0,-6),f=s.objects.find(x=>x.id===prefix+'floor');if(!f)throw Error('Building floor missing');
 const [x,,z]=f.position;const slots=[[-5.73,3.08,-3.8,Math.PI/2],[-5.73,3.08,-1.6,Math.PI/2],[-5.73,3.08,.6,Math.PI/2],[-5.73,3.08,2.8,Math.PI/2],[5.73,3.08,-3.8,-Math.PI/2],[5.73,3.08,-1.6,-Math.PI/2],[5.73,3.08,.6,-Math.PI/2],[5.73,3.08,2.8,-Math.PI/2],[-3.8,3.45,-5.22,0],[0,3.45,-5.22,0],[3.8,3.45,-5.22,0]];
 const p=slots.find(([dx,y,dz])=>!s.objects.some(o=>o.artwork&&Math.hypot(o.position[0]-x-dx,o.position[1]-y,o.position[2]-z-dz)<1.25));if(!p)throw Error('No free wall slot');
 s.objects.push({id:cmd.objectId,shape:'box',position:[x+p[0],p[1],z+p[2]],scale:[1.65,1.12,.09],rotation:[0,p[3],0],color:'#68503b',label:r.title,recordId:r.id,artwork:true,imageId:cmd.imageId,buildingRef:b.id,interactive:true});break;}
 case 'memory_note':{
 const records=s.knowledge?.records;
 if(!idok(cmd.id)||!records||!Object.hasOwn(records,cmd.id)||typeof cmd.text!=='string'||!cmd.text.trim()||cmd.text.length>8000)throw Error('Invalid memory note');
 const record=records[cmd.id];if(!Array.isArray(record.notes))record.notes=[];
 if(record.notes.length>=100)throw Error('Note limit reached');
 if(!idok(cmd.noteId))throw Error('Invalid note id');
 if(record.notes.some(n=>n.id===cmd.noteId))throw Error('Duplicate note');
 record.notes.push({id:cmd.noteId,text:cmd.text.trim(),at:new Date().toISOString(),author:'user'});
 record.updated=new Date().toISOString().slice(0,10);
 break;}
 case 'agent_move':if(!vector(cmd.position))throw Error('Invalid position');s.agent.position=cmd.position;break;
 case 'player_speak':if(typeof cmd.text!=='string'||!cmd.text.trim()||cmd.text.length>2000||!vector(cmd.position))throw Error('Invalid player message');s.player={position:cmd.position};s.messages.push({role:'player',text:cmd.text,at:Date.now()});s.messages=s.messages.slice(-100);break;
 case 'speak':if(typeof cmd.text!=='string'||!cmd.text.trim()||cmd.text.length>2000)throw Error('Invalid message');s.messages.push({role:'agent',text:cmd.text,at:Date.now()});s.messages=s.messages.slice(-100);break;
 default:throw Error('Unknown command');
 }
 s.revision++;return s;
}
